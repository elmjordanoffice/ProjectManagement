import { useContext, useEffect, type ReactNode } from 'react';
import { View, type DimensionValue } from 'react-native';
import Animated from 'react-native-reanimated';
import { partsWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { faultOf, readErrorText, saveErrorText, whyRefused } from '../../lib/readErrorText';
import { Icon } from '../../ui/Icon';
import { LockSimpleIcon, WifiSlashIcon } from '../../ui/icons';
import { edge, lined } from '../edge';
import type { Way } from '../hand';
import { useLongWait } from '../longWait';
import { useLook } from '../look';
import { usePage } from '../Page';
import { SheetContext } from '../Paper';
import { Target } from '../Target';
import { useInTile } from '../tiles/look';
import { Words } from '../Words';
import { Act, Acts, Go, WayOut } from './Buttons';
import type { ChangedMeanwhileProps, EmptyProps, LoadingProps, NothingProps, NotLoadedProps, NotSavedProps, NotSharedProps } from './contract';
import { Outline } from './Outline';
import { useTell } from './tell';
import { Warning } from './Warning';

const breath = { from: { opacity: 0.6 }, to: { opacity: 1 } };

/** On a tile, or on a sheet under its page's own name, so there is a heading over it already. */
function useUnderHeading(): boolean {
  const tile = useInTile();
  const sheet = useContext(SheetContext);
  return (tile?.within ?? 'ground') !== 'ground' || sheet?.title === 2;
}

/** Blocks the size of what is coming, so nothing moves when it is there. What a page says in large stands over its tiles, so on one no room is kept for it. */
export function Loading({ blocks: all, named }: LoadingProps) {
  const { locale, still, layout, letters, scale } = useLook();
  const under = useUnderHeading();
  const blocks = under && all.length > 1 ? all.filter((block) => block.kind !== 'large') : all;
  const long = useLongWait();
  const line = Math.round(letters('lead').lineHeight * 0.62);
  const height = (block: LoadingProps['blocks'][number]) => {
    if (block.kind === 'rows') return block.count * 50 * scale + (block.count - 1) * 12;
    if (block.kind === 'words') return block.count * (LINES.length * 26 * scale + 22) - 22 + 12;
    if (block.kind === 'drawing') return block.height;
    return { large: line * 2 + 12, title: 12, button: layout === 'phone' ? 50 : 44 }[block.kind];
  };
  // The room is kept from the first moment.
  if (!long) return <View testID="loading" style={{ alignSelf: 'stretch', height: blocks.reduce((sum, block) => sum + height(block), 0) + 12 * (blocks.length - 1) }} />;
  return (
    <Animated.View
      testID="loading"
      {...(named ? null : { role: 'img' as const, accessible: true, 'aria-label': partsWords(locale).loading })}
      style={[{ alignSelf: 'stretch', gap: 12 }, still ? null : { animationName: breath, animationDuration: 1200, animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' }]}
    >
      {blocks.map((block, i) => (
        <Blocks key={i} of={block} line={line} height={height(block)} />
      ))}
    </Animated.View>
  );
}

/** A paragraph's lines: the last one ends early. */
const LINES: readonly DimensionValue[] = ['96%', '100%', '58%'];
const ROWS: readonly DimensionValue[] = ['62%', '48%', '70%', '55%'];

function Blocks({ of: block, line, height }: { of: LoadingProps['blocks'][number]; line: number; height: number }) {
  const { scale } = useLook();
  if (block.kind === 'large') {
    return (
      <>
        <Bar width="78%" most={560} height={line} />
        <Bar width="56%" most={410} height={line} />
      </>
    );
  }
  if (block.kind === 'rows') {
    return Array.from({ length: block.count }, (_, i) => (
      <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 50 * scale }}>
        <Bar width={32} height={32} round={block.boxed ? 8 : 16} />
        <Bar width={ROWS[i % ROWS.length]!} height={12} />
      </View>
    ));
  }
  if (block.kind === 'words') {
    return (
      <View style={{ height, gap: 22, paddingTop: 12 }}>
        {Array.from({ length: block.count }, (_, i) => (
          <View key={i}>
            {LINES.map((width) => (
              <View key={String(width)} style={{ height: 26 * scale, justifyContent: 'center' }}>
                <Bar width={width} height={12} />
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  }
  if (block.kind === 'drawing') {
    const drawing = <Bar width="100%" height={height} round={corners.choice} />;
    if (!block.beside) return drawing;
    return (
      <View style={{ flexDirection: 'row', gap: 40 }}>
        <View style={{ flex: 1 }}>{drawing}</View>
        <Bar width={block.beside} height={height} round={corners.choice} />
      </View>
    );
  }
  if (block.kind === 'title') return <Bar width="44%" height={height} />;
  return <Bar width={168 * scale} height={height} round={corners.full} />;
}

function Bar({ width, most = '100%', height, round = corners.field }: { width: DimensionValue; most?: DimensionValue; height: number; round?: number }) {
  const { c } = useLook();
  return <View style={{ width, maxWidth: most, height, borderRadius: round, backgroundColor: c.fill, flexShrink: width === 32 ? 0 : 1 }} />;
}

/** In the place of the part that didn't load, and only there. It is ink: nothing of the person's is late or wrong. */
export function NotLoaded({ error, onRetry }: NotLoadedProps) {
  const { m } = useLook();
  const { title, body, again } = readErrorText({ m }, error);
  return (
    <View role="alert" style={{ alignSelf: 'stretch', paddingVertical: 8 }}>
      <Words weight="600">{title}</Words>
      {body ? (
        <Words as="note" tone="mute">
          {body}
        </Words>
      ) : null}
      {again ? (
        <Acts>
          <Act onPress={onRetry}>{m.common.retry}</Act>
        </Acts>
      ) : null}
    </View>
  );
}

/** One line at the top of the page for as long as there is no connection. */
export function NoConnection() {
  const { c, locale, scale } = useLook();
  const words = partsWords(locale).offline;
  const tell = useTell();
  useEffect(() => tell(words), [tell, words]);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
      <Icon icon={WifiSlashIcon} size={20 * Math.min(scale, 1.6)} color={c.mute} />
      <Words as="note" weight="500" tone="mute" style={{ flexShrink: 1 }}>
        {words}
      </Words>
    </View>
  );
}

/**
 * Beside the button that was pressed. What was typed or chosen stays. Where it says why, that says what to do as well, and nobody
 * is told to try again what the server would refuse again.
 */
export function NotSaved({ error, why: own, asked }: NotSavedProps) {
  const { locale, m } = useLook();
  const { notSaved, notCome, tryAgain } = partsWords(locale);
  const why = own ?? whyRefused(m, error);
  const known = !error || ['ours', 'unknown', ...(asked ? ['unreachable'] : []), ...(why ? ['busy'] : [])].includes(faultOf(error));
  const lead = asked ? notCome[asked] : notSaved;
  return (
    <View role="alert" style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, flexShrink: 1 }}>
      <Warning beside="note" size={18} />
      <Words as="note" weight="600" style={{ flexShrink: 1 }}>
        {!known ? saveErrorText({ m }, error) : why ? lead : `${lead} ${tryAgain}`}
        {why ? ' ' : null}
        {why ? (
          <Words weight="400" tone="mute">
            {why}
          </Words>
        ) : null}
      </Words>
    </View>
  );
}

const Start = ({ way }: { way: Way }) => <Go {...(way.href === undefined ? { onPress: way.onPress } : { href: way.href, before: way.before })}>{way.words}</Go>;

/** From this width of a tile its sentence has room beside two buttons. */
const ROOMY = 720;

/** A page or a view with nothing in it yet: a pale drawing of what will stand there, one sentence, and the way to begin, with the quiet one beside it. */
export function Empty({ of, says, go, second, live = false, children }: EmptyProps) {
  const { layout, scale } = useLook();
  const { width } = usePage();
  const phone = layout === 'phone';
  const beside = width / scale >= ROOMY;
  const [words, note] = typeof says === 'string' ? [says] : says;
  const most = 560 * Math.max(1, scale);
  return (
    <View testID="empty" style={{ alignSelf: 'stretch', gap: phone ? 18 : beside ? 40 : 30 }}>
      {of ? (
        <View aria-hidden>
          <Outline of={of} width={width} />
        </View>
      ) : null}
      <View style={beside ? { flexDirection: 'row', alignItems: 'center', gap: 32 } : { gap: phone ? 16 : 20 }}>
        <View aria-live={live ? 'polite' : undefined} style={{ flex: beside ? 1 : undefined, gap: 4 }}>
          <Words as="title" heading={2} style={{ maxWidth: most }}>
            {words}
          </Words>
          {note ? (
            <Words tone="mute" balance style={{ maxWidth: most }}>
              {note}
            </Words>
          ) : null}
        </View>
        {go || second ? (
          // The orange one stands at the tile's corner, or first under the words, and is heard and reached by the keys in the order it is seen in.
          <Acts pair>
            {beside ? second : go}
            {beside ? go : second}
          </Acts>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** A list with nothing in it, on a page that holds more: what belongs here, and the one way to start. A page that holds nothing is `Empty`. */
export function Nothing({ words, start }: NothingProps) {
  return (
    <View style={{ alignSelf: 'stretch', paddingVertical: 8 }}>
      <Words tone="mute">{words}</Words>
      {start ? (
        <View style={{ marginTop: 14 }}>
          <Start way={start} />
        </View>
      ) : null}
    </View>
  );
}

/** What this person can't open. The same words whether it doesn't exist or isn't theirs, so nothing leaks. */
export function NotShared({ back, words }: NotSharedProps) {
  const { c, locale, scale } = useLook();
  const under = useUnderHeading();
  return (
    <View style={{ alignSelf: 'stretch', paddingVertical: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon icon={LockSimpleIcon} size={20 * Math.min(scale, 1.6)} color={c.ink} />
        <Words weight="600" heading={under ? 2 : 1} landing balance={false} style={{ flexShrink: 1 }}>
          {words ?? partsWords(locale).notShared}
        </Words>
      </View>
      <Acts>
        <WayOut way={back} />
      </Acts>
    </View>
  );
}

/** Someone else gave a value while this person was giving theirs: both stand, and neither is offered before the other. */
export function ChangedMeanwhile({ who, theirs, yours, onKeep }: ChangedMeanwhileProps) {
  const { locale, layout } = useLook();
  const w = partsWords(locale);
  return (
    <View role="alert" style={{ alignSelf: 'stretch', gap: 10 }}>
      <Words weight="600">{w.changed.title}</Words>
      <View style={{ flexDirection: layout === 'phone' ? 'column' : 'row', gap: 10 }}>
        <Value from={w.theirs(who?.name ?? null)} onPress={() => onKeep('theirs')}>
          {theirs}
        </Value>
        <Value from={w.changed.yours} onPress={() => onKeep('yours')}>
          {yours}
        </Value>
      </View>
    </View>
  );
}

function Value({ from, onPress, children }: { from: string; onPress: () => void; children: ReactNode }) {
  const { c, lift, layout } = useLook();
  return (
    <Target
      to={{ onPress }}
      gives
      style={({ hovered }) => [
        { justifyContent: 'center', minHeight: 52, paddingVertical: 10, paddingHorizontal: 18, borderRadius: corners.choice, backgroundColor: c.raised },
        layout === 'phone' ? null : { flex: 1 },
        { boxShadow: hovered ? `${edge(c.control).boxShadow as string}, ${lift}` : lift, ...lined(1) },
      ]}
    >
      <Words as="note" tone="mute">
        {from}
      </Words>
      <Words weight="600">{children}</Words>
    </Target>
  );
}
