import { useRef, useState, type ReactNode } from 'react';
import { TextInput, View, type ViewStyle } from 'react-native';
import { chainWords, formatDate, partsWords, textDirection } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { typedDay } from '../../drawings/chain/typed';
import { domProps, isWeb, opensSelected, web } from '../../ui/web';
import { edge } from '../edge';
import { heardAs } from '../Heard';
import { useLook } from '../look';
import { MenuRow } from '../MenuRow';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import type { CellChange } from './contract';
import { Field } from './Fields';
import { Floating } from './Floating';
import { firstStop, menuKey } from './keys';
import type { Refusal } from './useRefused';
import { Warning } from './Warning';

/** How a cell is left: for its own row again, for the next one or the one before, or for wherever was pressed. */
export type Leaving = 'stay' | 'on' | 'back' | 'gone';

/** How far the edge of a cell reaches past its words, along the line and over it. Its row is no taller for it, open or not. */
const REACH = { marginHorizontal: -8, paddingHorizontal: 8, marginVertical: -4, paddingVertical: 4 } as const;

/** The cell on its element, so that the keyboard finds it (`useTableKeys`). */
export const cellMark = (row: string, column: string): object => (isWeb ? { dataSet: { cell: column, cellof: row } } : {});

export interface ChangeCellProps {
  row: string;
  column: string;
  /** The column's name and the row's, for whoever hears them. */
  title: string;
  name: string;
  change: CellChange;
  /** What was given last and wasn't kept. */
  refused?: Refusal | undefined;
  /** The keyboard, or the last press, is on it: a press now opens it. */
  here: boolean;
  /** Tab comes to it, and to nothing else in the table. */
  stop: boolean;
  open: boolean;
  end: boolean;
  /** Pressed: whether it was there before the press is the table's to know. */
  onPress: (row: string, column: string) => void;
  onLeave: (how: Leaving) => void;
  children: ReactNode;
}

/** A cell that can be changed where it stands. What it holds is given at once, and saved after; what was typed is kept by leaving it, and let go by Escape. */
export function ChangeCell({ row, column, title, name, change, refused, here, stop, open, end, onPress, onLeave, children }: ChangeCellProps) {
  const { c, locale, focusRing, layout } = useLook();
  const w = partsWords(locale).table;
  const cell = useRef<TargetNode>(null);
  const label = w.of(title, name);
  if (open && change.as === 'words') return <Typed change={change} refused={refused} label={label} onLeave={onLeave} />;
  const failed = refused ? w.refused({ typed: change.as === 'words', said: refused.said }) : null;
  const heard = heardAs(failed ? `${w.cell(title, change.said).replace(/\.$/, '')}. ${failed}` : w.cell(title, change.said));
  return (
    <>
      <Target
        ref={cell}
        to={{ onPress: () => onPress(row, column) }}
        ring="none"
        tabIndex={stop ? 0 : -1}
        aria-label={heard.label}
        aria-haspopup={change.as === 'one' ? 'menu' : change.as === 'day' ? 'dialog' : undefined}
        aria-expanded={change.as === 'words' ? undefined : open}
        {...cellMark(row, column)}
        style={({ hovered }) => [
          { flexGrow: 1, minHeight: layout === 'desktop' ? 32 : 44, justifyContent: 'center', alignItems: end ? 'flex-end' : 'stretch', ...REACH, borderRadius: corners.field / 1.5 },
          here || open ? edge(c.focus, focusRing) : hovered ? edge(c.control, 1) : null,
          web({ cursor: here && change.as === 'words' ? 'text' : 'pointer' }),
        ]}
      >
        {heard.words}
        <View aria-hidden={heard.hidden}>
          {children}
          {failed ? <NotKept words={failed} end={end} /> : null}
        </View>
      </Target>
      {open && change.as === 'one' ? <OneOf anchor={cell} label={label} change={change} onLeave={onLeave} /> : null}
      {open && change.as === 'day' ? <OneDay anchor={cell} title={title} label={label} change={change} refused={refused} onLeave={onLeave} /> : null}
    </>
  );
}

/** Under what a cell holds: that its last change wasn't kept. A narrow column of dates or figures has the words alone, under its own. */
export function NotKept({ words, end = false }: { words: string; end?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 2 }}>
      {end ? null : <Warning beside="small" size={16} />}
      <Words as="small" tone="lateInk" balance={false} align={end ? 'end' : 'start'} style={{ flexShrink: 1 }}>
        {words}
      </Words>
    </View>
  );
}

/** Words typed in the cell's own place, on as many lines as they need. Words that weren't kept are in it again. */
export function Typed({ change, refused, label, onLeave }: { change: Extract<CellChange, { as: 'words' }>; refused?: Refusal | undefined; label: string; onLeave: (how: Leaving) => void }) {
  const { c, dir, rtl, letters, focusRing } = useLook();
  // What it held when it was opened: only what is typed is kept, never an old value over one that has come since.
  const [from] = useState(change.said);
  const [text, setText] = useState(refused ? (refused.value ?? '') : from);
  const left = useRef(false);
  const leave = (keep: boolean, how: Leaving) => {
    if (left.current) return;
    left.current = true;
    const words = text.trim();
    if (keep && words !== from.trim() && (words || !change.needed)) change.onGive(words || null);
    onLeave(how);
  };
  const { marginHorizontal, marginVertical, ...room } = REACH;
  return (
    <View style={{ marginHorizontal, marginVertical, minHeight: 32 }}>
      {/* The same words under the field, unseen, make it as tall as they are. */}
      <Words as="note" aria-hidden style={{ ...room, opacity: 0 }}>
        {`${text}\u200b`}
      </Words>
      <TextInput
        multiline
        maxLength={change.most}
        value={text}
        onChangeText={(next) => setText(next.replace(/\s*\n\s*/g, ' '))}
        autoFocus
        // Words that weren't kept are gone on with, not typed over.
        {...opensSelected(!refused)}
        aria-label={label}
        submitBehavior="blurAndSubmit"
        onBlur={() => leave(true, 'gone')}
        onKeyPress={(e) => {
          const { key, shiftKey, isComposing } = e.nativeEvent as typeof e.nativeEvent & { shiftKey?: boolean; isComposing?: boolean };
          if (isComposing || (key !== 'Escape' && key !== 'Tab' && key !== 'Enter')) return;
          e.preventDefault();
          e.stopPropagation();
          leave(key !== 'Escape', key === 'Tab' ? (shiftKey ? 'back' : 'on') : 'stay');
        }}
        {...domProps({ dir: text ? textDirection(text, dir) : dir })}
        style={[
          { ...letters('note'), ...room, position: 'absolute', inset: 0, borderRadius: corners.field / 1.5, backgroundColor: c.raised, color: c.ink, textAlign: rtl ? 'right' : 'left', textAlignVertical: 'top' } as ViewStyle,
          edge(c.focus, focusRing),
          web({ outlineStyle: 'none', resize: 'none', overflow: 'hidden' }),
        ]}
      />
    </View>
  );
}

/** One of a few, in a menu under the cell. */
function OneOf({ anchor, label, change, onLeave }: { anchor: { current: TargetNode | null }; label: string; change: Extract<CellChange, { as: 'one' }>; onLeave: (how: Leaving) => void }) {
  return (
    <Floating anchor={anchor} onClose={() => onLeave('stay')} onLeave={(by) => onLeave(by === 'press' ? 'gone' : by)} role="menu" label={label} width={{ min: 220, max: 340 }} pad={{ padding: 8 }} onOpen={(within) => (firstStop(within) ?? within).focus({ preventScroll: true })} onKeyDown={menuKey}>
      {change.ways.map((way) => (
        <MenuRow
          key={way.id ?? ''}
          words={way.words}
          note={way.note}
          // The letter that gives it without opening this.
          end={way.key?.length === 1 ? way.key.toUpperCase() : undefined}
          chosen={way.on}
          to={{
            onPress: () => {
              if (!way.on) change.onGive(way.id);
              onLeave('stay');
            },
          }}
        />
      ))}
    </Floating>
  );
}

/** A day typed under the cell, with the day that was read beside it before it is kept. */
function OneDay({ anchor, title, label, change, refused, onLeave }: { anchor: { current: TargetNode | null }; title: string; label: string; change: Extract<CellChange, { as: 'day' }>; refused: Refusal | undefined; onLeave: (how: Leaving) => void }) {
  const { locale, m } = useLook();
  const { today } = change;
  const [day] = useState(change.day);
  const [text, setText] = useState(() => {
    const last = refused ? refused.value : day;
    return last ? formatDate(locale, last, 'long') : '';
  });
  const [wrong, setWrong] = useState(false);
  const read = text.trim() ? typedDay(text, today) : null;
  const left = useRef(false);
  const leave = (how: Leaving, kept = day) => {
    if (left.current) return;
    left.current = true;
    if (kept !== day) change.onGive(kept);
    onLeave(how);
  };
  /** Nothing typed is no day, where the cell may be left without one. What can't be read stays, with how a day is written. */
  const give = () => (read || (!text.trim() && !change.needed) ? leave('stay', read) : setWrong(true));
  return (
    <Floating
      anchor={anchor}
      onClose={() => leave('stay')}
      // Leaving it for somewhere else keeps a day that can be read, as leaving any cell does.
      onLeave={(by) => leave(by === 'press' ? 'gone' : by, read ?? day)}
      role="dialog"
      label={label}
      width={{ max: 280 }}
      pad={{ padding: 16 }}
      onOpen={(within) => {
        const field = within.querySelector('input');
        field?.focus({ preventScroll: true });
        field?.select();
      }}
    >
      <Field
        label={title}
        value={text}
        onChange={(next) => {
          setText(next);
          setWrong(false);
        }}
        onSubmit={give}
        help={read ? partsWords(locale).wholeDay(read) : m.common.dateHint}
        error={wrong ? chainWords(locale, today).ruler.unread(today) : null}
      />
    </Floating>
  );
}
