import { Children, Fragment, isValidElement, useContext, useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { columnDate, formatNumber, opening, ownDay, partsWords, rowPeople, slipSoBy } from '@almodeer/i18n';
import { LINE_MOST, marks } from '@almodeer/tokens';
import { Stone } from '../../drawings/marks';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon, CaretRightIcon, CaretUpIcon, LockSimpleIcon } from '../../ui/icons';
import { domProps, web } from '../../ui/web';
import { InPanel } from '../inPanel';
import { useLook } from '../look';
import { useFaded } from '../pictured';
import { Target, type TargetNode } from '../Target';
import { Words, type TextNode, type WordsProps } from '../Words';
import type { CountRowProps, DatedRowProps, FactOfProps, FactsProps, LockedProps, RowProps, RowsProps, StonesKeyProps } from './contract';
import { Acts, AtEnd, LEVEL } from './Buttons';
import { usePlace } from './landing';
import { Unfolds } from './Unfolds';

/** Rows under each other. Only a line parts them. */
export function Rows({ label, shares = false, children }: RowsProps) {
  const { c, scale } = useLook();
  const room = shares ? <View aria-hidden style={{ flexGrow: 1, maxHeight: SHARE * scale }} /> : null;
  return (
    <View role="list" aria-label={label} style={{ alignSelf: 'stretch', flexGrow: shares ? 1 : undefined }}>
      {Children.toArray(children).map((row, i) => (
        <Fragment key={i}>
          {i ? (
            <>
              {room}
              <View aria-hidden style={{ height: 1, flexShrink: 0, backgroundColor: c.hair }} />
              {room}
            </>
          ) : null}
          <View role="listitem">{row}</View>
        </Fragment>
      ))}
    </View>
  );
}
/** The most room that a row takes over and under it, where it shares in what a taller tile beside it leaves. */
const SHARE = 12;

/** Between two facts: the dot in the middle of it. Two spaces and a dot of the note's own letters. */
const DOT = 12;

/**
 * Facts beside each other. Each brings its dot before it, and the dot of the first on a line falls outside what is
 * shown, so none ever stands at the end of a line or the start of one.
 */
export function Facts({ of }: FactsProps) {
  const { scale } = useLook();
  const dot = DOT * scale;
  return (
    <View style={[LEVEL, { overflow: 'hidden', alignSelf: 'stretch' }]}>
      <View style={[LEVEL, { flexDirection: 'row', flexWrap: 'wrap', marginStart: -dot }]}>
        {of.filter(Boolean).map((fact, i) => (
          <View key={i} style={[LEVEL, { flexDirection: 'row', maxWidth: '100%' }]}>
            {/* It keeps its width beside a fact that takes several lines, or their first letters would fall outside with it. */}
            <Words as="note" tone="mute" align="center" hidden style={{ width: dot, flexShrink: 0 }}>
              ·
            </Words>
            <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
              {fact}
            </Words>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * One fact and whose it is, on one line: "Decided 24 February · Qamar patient portal". The fact stands whole and the name
 * takes what is left, cut at a word's end. Where hardly anything is left, as with large letters, it has a line of its own, and
 * on a phone wherever it wouldn't stand whole.
 */
export function FactOf({ fact, name }: FactOfProps) {
  const { layout, scale } = useLook();
  const dot = DOT * scale;
  const part = (words: ReactNode, grows: boolean) => (
    <View style={[LEVEL, { flexDirection: 'row', maxWidth: '100%' }, grows ? { flexGrow: 1, flexShrink: 1, flexBasis: layout === 'phone' ? 'auto' : NAME_FROM * scale } : null]}>
      <Words as="note" tone="mute" align="center" hidden style={{ width: dot, flexShrink: 0 }}>
        ·
      </Words>
      <View style={[LEVEL, { flexGrow: grows ? 1 : 0, flexShrink: 1, minWidth: 0 }]}>{words}</View>
    </View>
  );
  return (
    <View style={[LEVEL, { overflow: 'hidden', alignSelf: 'stretch' }]}>
      <View style={[LEVEL, { flexDirection: 'row', flexWrap: 'wrap', marginStart: -dot }]}>
        {fact ? part(fact, false) : null}
        {part(
          <Words as="note" tone="mute" record={1} balance={false}>
            {name}
          </Words>,
          true,
        )}
      </View>
    </View>
  );
}
/** Less of a name than this says nothing. */
const NAME_FROM = 100;

/** Several things said of a record, each on a line of its own. */
export function Lines({ of }: FactsProps) {
  return (
    <View style={[LEVEL, { alignSelf: 'stretch' }]}>
      {of.filter(Boolean).map((line, i) => (
        <Under key={i} note={line} />
      ))}
    </View>
  );
}

/** Whether the ends of a line stand one over the other, because the letters are large. */
export function useStacked(): boolean {
  const { layout, scale } = useLook();
  return scale >= 1.6 || (layout === 'phone' && scale >= 1.25);
}

/** What a row is called. Where it opens, this is the link, and the whole row is its to press. */
function Name({ name, whole = false, weight, open, label, here, landing }: { name: ReactNode; whole?: boolean; weight: '500' | '600'; open: RowProps['open']; label?: string; here: boolean; landing: string | undefined }) {
  const link = usePlace<TargetNode>(open ? landing : undefined);
  const alone = usePlace<TextNode>(open ? undefined : landing);
  const inPanel = useContext(InPanel);
  const { scale } = useLook();
  const words = (under: boolean) => (
    <Words ref={alone} landing={!open && !!landing} record={typeof name === 'string' && (whole ? 'whole' : true)} balance tight={inPanel ? 'panel' : true} weight={weight} style={{ maxWidth: LINE_MOST * scale, textDecorationLine: under ? 'underline' : undefined }}>
      {name}
    </Words>
  );
  if (!open) return words(false);
  return (
    <Target ref={link} to={open} aria-label={label} {...domProps({ 'aria-current': here ? 'true' : undefined })} style={[LEVEL, { alignSelf: 'stretch' }]}>
      {({ hovered }) => (
        <>
          {words(hovered)}
          <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 1 }} />
        </>
      )}
    </Target>
  );
}

/** What is said under a name. `Facts` and `Lines` set their own words. */
export function Under({ note }: { note: ReactNode }) {
  const maxWidth = LINE_MOST * useLook().scale;
  if (note === null || note === undefined || note === false || note === '') return null;
  // What somebody wrote is a line in its own language, not a run inside the reader's.
  if (isValidElement<WordsProps>(note) && note.type === Words && note.props.record) return <Words as="note" tone="mute" balance={false} {...note.props} style={[{ maxWidth }, note.props.style]} />;
  return typeof note === 'object' && 'type' in note && (note.type === Facts || note.type === FactOf || note.type === Lines) ? (
    note
  ) : (
    // No line of it is left with one short word.
    <Words as="note" tone="mute" style={[{ maxWidth }, web({ textWrap: 'pretty' })]}>
      {note}
    </Words>
  );
}

const frame = (phone: boolean) => ({ minHeight: phone ? 52 : 50, paddingVertical: 10 });

/** One record: its mark, its name with what is said of it, and what stands at its end. A stone and what is at the end stand on the name's own line, a face and the caret at the row's middle. */
export function Row({ mark, face, name, whole, plain = false, note, runs = false, acts, end, open, caret = false, here = false, landing }: RowProps) {
  const { c, layout, scale } = useLook();
  const faded = useFaded();
  const stacked = useStacked();
  const gap = useContext(InPanel) ? 12 : 16;
  const called = <Name name={name} whole={whole} weight={plain ? '500' : '600'} open={open} here={here} landing={landing} />;
  const ends = stacked ? null : <End>{end}</End>;
  return (
    <View style={[{ flexDirection: 'row', alignItems: face && acts ? 'flex-start' : 'center', gap }, frame(layout === 'phone')]}>
      {face}
      <View style={[LEVEL, { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap }]}>
        {/* One column, whichever stone it is, so that every name starts at the same place. */}
        {mark ? <View style={{ minWidth: marks.stone.flat[0] * scale, alignItems: 'center' }}>{mark}</View> : null}
        <View style={[LEVEL, { flex: 1, minWidth: 0 }]}>
          {runs ? (
            <View style={[LEVEL, { flexDirection: 'row', alignItems: 'baseline', gap }]}>
              <View style={[LEVEL, { flex: 1, minWidth: 0 }]}>{called}</View>
              {ends}
            </View>
          ) : (
            called
          )}
          <Under note={note} />
          <OnRow acts={acts} />
          {stacked ? <End under>{end}</End> : null}
        </View>
        {runs ? null : ends}
      </View>
      {caret ? (
        <View style={faded}>
          <Icon icon={CaretRightIcon} weight="bold" directional size={14} color={c.mute} />
        </View>
      ) : null}
    </View>
  );
}

/** What is done about a row from the row itself. It stands over the row, which is itself pressed. */
function OnRow({ acts }: Pick<RowProps, 'acts'>) {
  return acts ? (
    <View style={{ zIndex: 2 }}>
      <Acts>{acts}</Acts>
    </View>
  ) : null;
}

/** What stands at a row's end, or under its words where the letters are large: words in the note's letters, or a part of its own. */
function End({ under = false, children }: { under?: boolean; children: ReactNode }) {
  if (children === null || children === undefined) return null;
  const most = under ? undefined : '52%';
  return typeof children === 'string' ? (
    <Words as="note" tone="mute" align={under ? 'start' : 'end'} style={{ maxWidth: most }}>
      {children}
    </Words>
  ) : (
    <View style={[LEVEL, { flexShrink: 0, maxWidth: most, alignSelf: under ? 'flex-start' : 'auto' }]}>{under ? children : <AtEnd>{children}</AtEnd>}</View>
  );
}

/** How wide the column of dates is: as wide as its longest date, and 12 more at least, so a date and a name never read as one phrase. */
const COLUMN = { en: { phone: 68, other: 84 }, ar: { phone: 84, other: 92 } };
const COLUMN_OF_TWO = { en: 108, ar: 124 };

/** The date first, then the thing, then whose it is and what is said of it. On a day off the contract's own day comes first, and the working day to be done by under the name. */
export function DatedRow({ when, today, two = false, who = [], name, whole = false, note, acts, end, face, open, caret = false, here = false, landing }: DatedRowProps) {
  const { c, locale, layout, scale } = useLook();
  const stacked = useStacked();
  const over = stacked || (whole && layout === 'phone');
  const day = when ? columnDate(locale, today, { on: ownDay(when), ...(when.or ? { or: when.or } : {}) }) : partsWords(locale).noDate;
  const wide = two || !!when?.or || (when?.on ?? today).slice(0, 4) !== today.slice(0, 4);
  const column = (wide ? COLUMN_OF_TWO[locale] : COLUMN[locale][layout === 'phone' ? 'phone' : 'other']) * scale;
  const facts = [
    when?.off && !when.or ? opening(slipSoBy({ locale, today }, when.off)) : null,
    who.length ? rowPeople(locale, who.map((person) => person.name)) : null,
    note,
  ].filter((fact) => fact !== null && fact !== undefined && fact !== '');
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline', gap: 16 }, frame(layout === 'phone')]}>
      <View style={[LEVEL, { flex: 1, minWidth: 0 }, over ? null : { flexDirection: 'row', alignItems: 'baseline', gap: 16 }]}>
        <Words weight="600" tight style={over ? undefined : { width: column }}>
          {day}
        </Words>
        <View style={[LEVEL, { minWidth: 0 }, over ? null : { flex: 1 }]}>
          <Name name={name} whole={whole} weight="500" open={open} label={typeof name === 'string' ? `${name}${locale === 'ar' ? '، ' : ', '}${day}` : undefined} here={here} landing={landing} />
          <Under note={facts.length > 1 ? <Facts of={facts} /> : facts[0]} />
          <OnRow acts={acts} />
          {stacked ? <End under>{end}</End> : null}
        </View>
      </View>
      {stacked ? null : <End>{end}</End>}
      {face ? <View style={{ alignSelf: 'center' }}>{face}</View> : null}
      {caret ? (
        <View style={{ alignSelf: 'center' }}>
          <Icon icon={CaretRightIcon} weight="bold" directional size={14} color={c.mute} />
        </View>
      ) : null}
    </View>
  );
}

/** Work with no date: how many, of what, and the way in. */
export function CountRow({ count, words, open, end, did }: CountRowProps) {
  const { locale, layout, scale } = useLook();
  const stacked = useStacked();
  const phone = layout === 'phone';
  if (did) return <View style={[frame(phone), { justifyContent: 'center', paddingVertical: 4 }]}>{did}</View>;
  return (
    <View style={stacked ? { alignItems: 'flex-start' } : { flexDirection: 'row', alignItems: 'center' }}>
      <Target to={open} style={[{ ...(stacked ? { width: '100%' } : { flex: 1 }), flexDirection: 'row', alignItems: 'center', gap: 16 }, frame(phone)]}>
        {({ hovered }) => (
          <>
            <Words as="name" figures style={{ width: (phone ? 36 : 44) * scale }}>
              {formatNumber(locale, count)}
            </Words>
            <Words weight="500" tight style={{ flex: 1, textDecorationLine: hovered ? 'underline' : 'none' }}>
              {words}
            </Words>
          </>
        )}
      </Target>
      {end && !stacked ? <AtEnd>{end}</AtEnd> : end}
    </View>
  );
}

/** What each stone means, once: under a list or a tile's stones, or at the end of a heading for all that stands under it. */
export function StonesKey({ of, atEnd = false }: StonesKeyProps) {
  return (
    // At the end of a heading it keeps to the heading's width, and with larger text it takes more lines.
    <View style={{ flexShrink: 1, maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginTop: atEnd ? 0 : 12 }}>
      {of.map(({ state, words }) => (
        <View key={state} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, maxWidth: '100%' }}>
          <Stone state={state} />
          <Words as="small" tone="mute" style={{ flexShrink: 1 }}>
            {words}
          </Words>
        </View>
      ))}
    </View>
  );
}

/**
 * What only this person may see. Folded, it says neither what is in it nor how much, because someone may be looking at
 * the screen; it is folded each time its page opens. The page's small ways out stand at the other end of its line, or
 * under it on a phone.
 */
export function Locked({ children, end }: LockedProps) {
  const { c, locale, layout } = useLook();
  const [open, setOpen] = useState(false);
  const id = useId();
  const stacked = useStacked() || layout === 'phone';
  return (
    <View style={{ alignSelf: 'stretch' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 24 }}>
        <Target
          to={{ onPress: () => setOpen(!open) }}
          aria-expanded={open}
          {...domProps({ 'aria-controls': open ? id : undefined })}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 8 }}
        >
          <Icon icon={LockSimpleIcon} size={20} color={c.mute} />
          <Words weight="500" tone="mute" tight>
            {partsWords(locale).private}
          </Words>
          <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={14} color={c.mute} />
        </Target>
        {end && !stacked ? <Acts>{end}</Acts> : null}
      </View>
      <Unfolds open={open} id={id}>
        {children}
      </Unfolds>
      {end && stacked ? (
        <View style={{ marginTop: 8 }}>
          <Acts>{end}</Acts>
        </View>
      ) : null}
    </View>
  );
}
