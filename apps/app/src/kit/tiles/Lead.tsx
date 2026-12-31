import { Children, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { FIGURE_GROWS } from '@almodeer/tokens';
import { lateTicks } from '@almodeer/charts';
import { personName } from '@almodeer/i18n';
import { Face } from '../../drawings/marks';
import { Icon } from '../../ui/Icon';
import { CaretRightIcon, CheckIcon } from '../../ui/icons';
import { domProps, isWeb } from '../../ui/web';
import { FaceRow } from '../FaceRow';
import { heardAs } from '../Heard';
import { useLook } from '../look';
import { Act, Acts, Done } from '../parts/Buttons';
import { Facts } from '../parts/Rows';
import type { Press } from '../hand';
import { Target } from '../Target';
import { Words } from '../Words';
import type { LateRow, LeadFootProps, LeadLineProps } from './contract';
import { Beside, Digits } from './Figure';
import { Settles, settles } from './Settles';
import { CornerArrow, Tile, useTileRoom } from './Tile';

/** The lead tile's figure and the sentence it begins. It is the tile's heading, read as one: "19 commitments wait on two late tasks". */
export function LeadLine({ open, ...line }: LeadLineProps) {
  if (!open) return <Line {...line} />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Line {...line} />
      </View>
      <CornerArrow way={open} />
    </View>
  );
}

function Line({ figure, unit, words }: Omit<LeadLineProps, 'open'>) {
  const { layout, scale } = useLook();
  const room = useTileRoom();
  const phone = layout === 'phone';
  // Larger words than the line beside the figure can hold go under it, as a sum's do.
  const under = !!figure && (!!unit || room.width / Math.min(scale, FIGURE_GROWS * 1.2) < 270);
  return (
    <View
      role="heading"
      accessible
      {...domProps({ 'aria-level': 2 })}
      style={{ flexDirection: under ? 'column' : 'row', alignItems: under ? 'flex-start' : 'center', columnGap: phone ? 14 : 18, rowGap: 8 }}
    >
      {figure && unit ? <LeadSum value={figure} unit={unit} /> : figure ? <Digits size="lead">{figure}</Digits> : null}
      <Words as="lead" weight="500" balance style={{ flexShrink: 1, maxWidth: figure && !unit ? 290 * Math.max(1, scale) : 560 }}>
        {words}
      </Words>
    </View>
  );
}

/** The currency stands small beside the sum, where the language says it. Both are in the heading's one sentence, so neither is heard apart. */
function LeadSum({ value, unit }: { value: string; unit: string }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 10, maxWidth: '100%' }}>
      <Beside
        unit={
          <Words weight="500" tone="mute" style={{ marginTop: 6 }}>
            {unit}
          </Words>
        }
      >
        <Digits size="lead">{value}</Digits>
      </Beside>
    </View>
  );
}

const TICKS = { width: 140, height: 18 } as const;

/** On the smallest phones the dark tile stands closer, so that its action is whole over the tab bar. */
const SHORT = 600;
function useShort(): boolean {
  const { layout, window } = useLook();
  return layout === 'phone' && window.height < SHORT;
}

/**
 * The one or two late things a lead tile is about: who has it, what it is, and how late, a tick for each day. On a phone
 * the days stand after the person's name, and their number says what the ticks did.
 */
export function LateRows({ rows }: { rows: readonly LateRow[] }) {
  const { layout, scale } = useLook();
  const { width } = useTileRoom();
  const short = useShort();
  const wide = width / scale >= 480;
  return (
    <View role="list" style={{ marginTop: short ? 2 : layout === 'phone' ? 8 : 14 }}>
      {rows.map((row) => (
        <View key={row.id} role="listitem">
          <Late row={row} wide={wide} />
        </View>
      ))}
    </View>
  );
}

/** On the corner of a face: whoever it is was asked today. It is the same way round in both languages. */
function AskedTick({ of }: { of: string }) {
  const { c } = useLook();
  return (
    <View aria-hidden {...settles('tick', of)} style={{ position: 'absolute', end: -3, bottom: -3, width: TICK, height: TICK, borderRadius: TICK / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ink }}>
      <Icon icon={CheckIcon} weight="bold" size={12} color={c.paper} />
    </View>
  );
}
const TICK = 20;

function Late({ row: { id, who, name, days, late, note, since, asked, open }, wide }: { row: LateRow; wide: boolean }) {
  const { layout, locale } = useLook();
  const short = useShort();
  const style = { flexDirection: 'row', alignItems: 'center', gap: wide ? 14 : 12, minHeight: 44, paddingVertical: short ? 5 : layout === 'phone' ? 9 : 13 } as const;
  // The work is late, never whoever has it: it stands at the row's own end, or on a line of its own, and not after their name.
  const said = late ? (
    <Words as="note" weight="600" tone="lateInk" align={wide ? 'end' : undefined} piece style={wide ? { minWidth: 100 } : undefined}>
      {late}
    </Words>
  ) : null;
  const inside = (
    <>
      <View>
        <Face {...who} size="tile" />
        {asked ? <AskedTick of={id} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words weight="600" record tight>
          {name}
        </Words>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
          <View style={{ flexGrow: 1, flexShrink: 1 }}>
            <Facts of={[note ?? personName(locale, who.name), since]} />
          </View>
          {wide ? null : said}
        </View>
      </View>
      {wide && late ? <DayTicks of={id} days={days} /> : null}
      {wide ? said : null}
    </>
  );
  return open ? (
    <Target to={open} style={style}>
      {inside}
    </Target>
  ) : (
    <View style={style}>{inside}</View>
  );
}

/** One tick for each late day, growing stronger to today. The words at its end say the number. On the way to the Schedule they become the end of the task's bar (`shell/between.tsx`). */
function DayTicks({ of, days }: { of: string; days: number }) {
  const { c, rtl } = useLook();
  const { ticks, tick, bar } = lateTicks(days, TICKS.width);
  return (
    <View aria-hidden {...(isWeb ? { dataSet: { lateDays: of } } : null)} style={{ width: TICKS.width, height: TICKS.height, flexShrink: 0, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
      <Svg width={TICKS.width} height={TICKS.height}>
        {bar ? <Rect y={6} width={TICKS.width} height={6} rx={3} fill={c.late} /> : null}
        {ticks.map(({ x, opacity }) => (
          <Rect key={x} x={x} width={tick} height={TICKS.height} rx={tick / 2} fill={c.late} opacity={opacity} />
        ))}
      </Svg>
    </View>
  );
}

/** The one tile of a page with nothing on it yet, whose title says what is missing: a line on what belongs there, and the way to begin. */
export function BeginTile({ words, children }: { words: string; children?: ReactNode }) {
  return (
    <Tile tone="lead" size="full">
      <Words balance style={{ maxWidth: 620 }}>{words}</Words>
      {children ? <LeadFoot>{children}</LeadFoot> : null}
    </Tile>
  );
}

/** The lead tile's action, whole and early: on a phone it stands before the line of who waits, or the tab bar would cover it. */
export function LeadFoot({ children, done, apart, behind }: LeadFootProps) {
  const { c, layout, rtl, still } = useLook();
  const phone = layout === 'phone';
  const short = useShort();
  const rest = Children.toArray(children);
  const did = done ? [done].flat() : [];
  const acts = (
    <View style={{ gap: 4 }}>
      {did.map((one) => (
        <View key={one.landing ?? one.words} {...settles('part')}>
          <Done {...one} />
        </View>
      ))}
      {apart ? (
        <View {...settles('part')}>
          <Acts>
            <Words as="note" tone="mute">
              {apart.note}
            </Words>
            {apart.act ? <Act small {...apart.act} leaves /> : null}
          </Acts>
        </View>
      ) : null}
      {rest.length ? (
        <View {...settles('each')} style={[phone ? { gap: 8 } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }, did.length || apart ? { marginTop: 8 } : null]}>
          {children}
        </View>
      ) : null}
    </View>
  );
  const who = behind ? (
    <View {...settles('part')}>
      <Behind {...behind} />
    </View>
  ) : null;
  return (
    <Settles when={[...did.flatMap((one) => [one.words, one.undo && 'undo']), apart?.note, apart?.act && 'act', rest.length].join('|')} still={still} colour={c.accent} rtl={rtl} style={{ marginTop: 'auto', paddingTop: short ? 8 : phone ? 14 : behind ? 8 : 22, gap: phone ? 16 : 22 }}>
      {phone ? acts : null}
      {who}
      {phone ? null : acts}
    </Settles>
  );
}

/** Who waits, as a line that is read, or pressed where it leads to all of them. */
function Behind({ open, ...line }: NonNullable<LeadFootProps['behind']>) {
  const { c, locale } = useLook();
  if (!open) return <Waiting {...line} />;
  const { words, ...to } = open;
  const said = [line.words].flat().join(locale === 'ar' ? '، ' : ', ').replace(/\.$/, '');
  const { label, words: heard, hidden } = heardAs(`${said}. ${words}`);
  return (
    <Target to={to as Press} aria-label={label} style={{ minHeight: 44, justifyContent: 'center' }}>
      {({ hovered }) => (
        <>
          {heard}
          <View aria-hidden={hidden} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Waiting {...line} lit={hovered} />
            </View>
            <Icon icon={CaretRightIcon} weight="bold" directional size={14} color={hovered ? c.ink : c.mute} />
          </View>
        </>
      )}
    </Target>
  );
}

function Waiting({ people = [], more, words, lit = false }: Omit<NonNullable<LeadFootProps['behind']>, 'open'> & { lit?: boolean }) {
  const tone = lit ? 'ink' : 'mute';
  if (!people.length && !more && typeof words === 'string')
    return (
      <Words tone={tone} balance>
        {words}
      </Words>
    );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <FaceRow people={people.map((who, i) => ({ id: `${who.name}-${i}`, ...who }))} more={more} />
      {typeof words === 'string' ? (
        <Words as="note" tone={tone} balance style={{ flex: 1 }}>
          {words}
        </Words>
      ) : (
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          {words.map((line, i) => (
            <Words key={line} as="note" tone={tone} record={i < words.length - 1}>
              {line}
            </Words>
          ))}
        </View>
      )}
    </View>
  );
}
