import { Children, isValidElement, useContext, useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { columnDate, formatNumber, partsWords, rowPeople } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { Stone, Stones } from '../../drawings/marks';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon, CaretRightIcon, CaretUpIcon, LockSimpleIcon } from '../../ui/icons';
import { domProps, web } from '../../ui/web';
import { useLook } from '../look';
import { Target, type TargetNode } from '../Target';
import { Words, type TextNode, type WordsProps } from '../Words';
import type { CountRowProps, DatedRowProps, FactsProps, LockedProps, RestsOnProps, RowProps, RowsProps, StonesKeyProps, StonesRowProps, SumProps } from './contract';
import { Acts, AtEnd, InPanel } from './Buttons';
import { usePlace } from './landing';
import { Unfolds } from './Unfolds';

/**
 * What stands between a row and its link: it holds nothing of its own up, so the link's whole-row target covers all of it
 * and what is pressed by itself in the row stands above that.
 */
const LEVEL = [{ position: 'static' as const }, web({ zIndex: 'auto' })];

/** Rows under each other. Only a line parts them. */
export function Rows({ label, children }: RowsProps) {
  const { c } = useLook();
  return (
    <View role="list" aria-label={label} style={{ alignSelf: 'stretch' }}>
      {Children.toArray(children).map((row, i) => (
        <View key={i} role="listitem" style={i ? { borderTopWidth: 1, borderColor: c.hair } : null}>
          {row}
        </View>
      ))}
    </View>
  );
}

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
function Name({ name, weight, open, label, here, landing }: { name: ReactNode; weight: '500' | '600'; open: RowProps['open']; label?: string; here: boolean; landing: string | undefined }) {
  const link = usePlace<TargetNode>(open ? landing : undefined);
  const alone = usePlace<TextNode>(open ? undefined : landing);
  const inPanel = useContext(InPanel);
  const words = (under: boolean) => (
    <Words ref={alone} landing={!open && !!landing} record={typeof name === 'string'} balance tight={inPanel ? 'panel' : true} weight={weight} style={under ? { textDecorationLine: 'underline' } : undefined}>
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
  if (note === null || note === undefined || note === false || note === '') return null;
  // What somebody wrote is a line in its own language, not a run inside the reader's.
  if (isValidElement<WordsProps>(note) && note.type === Words && note.props.record) return <Words as="note" tone="mute" balance={false} {...note.props} />;
  return typeof note === 'object' && 'type' in note && (note.type === Facts || note.type === Lines) ? (
    note
  ) : (
    // No line of it is left with one short word.
    <Words as="note" tone="mute" style={web({ textWrap: 'pretty' })}>
      {note}
    </Words>
  );
}

const frame = (phone: boolean) => ({ minHeight: phone ? 52 : 50, paddingVertical: 10 });

/** One record: its mark, its name with what is said of it, and what stands at its end. A stone and what is at the end stand on the name's own line, a face and the caret at the row's middle. */
export function Row({ mark, face, name, plain = false, note, acts, end, open, caret = false, here = false, landing }: RowProps) {
  const { c, layout, scale } = useLook();
  const stacked = useStacked();
  const gap = useContext(InPanel) ? 12 : 16;
  return (
    <View style={[{ flexDirection: 'row', alignItems: face && acts ? 'flex-start' : 'center', gap }, frame(layout === 'phone')]}>
      {face}
      <View style={[LEVEL, { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap }]}>
        {/* One column, whichever stone it is, so that every name starts at the same place. */}
        {mark ? <View style={{ minWidth: marks.stone.flat[0] * scale, alignItems: 'center' }}>{mark}</View> : null}
        <View style={[LEVEL, { flex: 1, minWidth: 0 }]}>
          <Name name={name} weight={plain ? '500' : '600'} open={open} here={here} landing={landing} />
          <Under note={note} />
          <OnRow acts={acts} />
          {stacked ? <End under>{end}</End> : null}
        </View>
        {stacked ? null : <End>{end}</End>}
      </View>
      {caret ? <Icon icon={CaretRightIcon} weight="bold" directional size={14} color={c.mute} /> : null}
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

/** The date first, then the thing, then whose it is and what is said of it. */
export function DatedRow({ when, today, two = false, who = [], name, note, acts, end, open, caret = false, here = false, landing }: DatedRowProps) {
  const { c, locale, layout, scale } = useLook();
  const stacked = useStacked();
  const day = when ? columnDate(locale, today, { on: when.on, ...(when.or ? { or: when.or } : {}) }) : partsWords(locale).noDate;
  const wide = two || !!when?.or || (when?.on ?? today).slice(0, 4) !== today.slice(0, 4);
  const column = (wide ? COLUMN_OF_TWO[locale] : COLUMN[locale][layout === 'phone' ? 'phone' : 'other']) * scale;
  const facts = [who.length ? rowPeople(locale, who.map((person) => person.name)) : null, note].filter((fact) => fact !== null && fact !== undefined && fact !== '');
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'baseline', gap: 16 }, frame(layout === 'phone')]}>
      <View style={[LEVEL, { flex: 1, minWidth: 0 }, stacked ? null : { flexDirection: 'row', alignItems: 'baseline', gap: 16 }]}>
        <Words weight="600" tight style={stacked ? undefined : { width: column }}>
          {day}
        </Words>
        <View style={[LEVEL, { minWidth: 0 }, stacked ? null : { flex: 1 }]}>
          <Name name={name} weight="500" open={open} label={typeof name === 'string' ? `${name}${locale === 'ar' ? '، ' : ', '}${day}` : undefined} here={here} landing={landing} />
          <Under note={facts.length > 1 ? <Facts of={facts} /> : facts[0]} />
          <OnRow acts={acts} />
          {stacked ? <End under>{end}</End> : null}
        </View>
      </View>
      {stacked ? null : <End>{end}</End>}
      {caret ? (
        <View style={{ alignSelf: 'center' }}>
          <Icon icon={CaretRightIcon} weight="bold" directional size={14} color={c.mute} />
        </View>
      ) : null}
    </View>
  );
}

/** Work with no date: how many, of what, and the way in. */
export function CountRow({ count, words, open }: CountRowProps) {
  const { locale, layout, scale } = useLook();
  const phone = layout === 'phone';
  return (
    <Target to={open} style={[{ flexDirection: 'row', alignItems: 'center', gap: 16 }, frame(phone)]}>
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
  );
}

/** A state, spelt out: a stone for each and their count in words, on the words' own line. */
export function StonesRow({ of, words }: StonesRowProps) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 10, rowGap: 2 }}>
      <Stones of={of} />
      <Words as="note" tone="mute">
        {words}
      </Words>
    </View>
  );
}

/** What each stone in a list means, once under it. */
export function StonesKey({ of }: StonesKeyProps) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4, marginTop: 14 }}>
      {of.map(({ state, words }) => (
        <View key={state} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7, maxWidth: '100%' }}>
          <Stone state={state} />
          <Words as="small" tone="mute" style={{ flexShrink: 1 }}>
            {words}
          </Words>
        </View>
      ))}
    </View>
  );
}

/** A page behind this one. What is missing there is in ink, so the eye finds the gaps. */
export function RestsOn({ name, fact, missing = false, stones, open }: RestsOnProps) {
  return (
    <Row
      name={<>{name}</>}
      note={<Words tone={missing ? 'ink' : 'mute'}>{fact}</Words>}
      end={stones?.length ? <Stones of={stones} /> : undefined}
      open={open}
    />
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

/** Figures and signs alone have no direction of their own, so these are told theirs. */
const fromLeft = (figures: string) => `\u2066${figures}\u2069`;

/** A sum that can be worked out again. Figures read from the left in both languages, and it breaks only before what it comes to. */
export function Sum(sum: SumProps) {
  const { rtl } = useLook();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, direction: 'ltr', justifyContent: rtl ? 'flex-end' : 'flex-start' }}>
      <Words weight="500" figures piece>
        {fromLeft(sum.left)}
      </Words>
      <Words weight="500" figures piece>
        {fromLeft(`= ${sum.right}`)}
      </Words>
    </View>
  );
}
