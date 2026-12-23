/** Words and lists of a plan. Someone who may change them types over them where they stand; their reader gets the same sheet. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { LIMITS, type ListItem, type ListSection, type PlanRef, type TextSection } from '@almodeer/domain';
import { interpolate, planPageWords } from '@almodeer/i18n';
import { Noted, useLanding, useLook, Words, type LineNote } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { OnInk, Typed, useMargin } from '../../kit/sheet';
import { newId } from '../data';
import { unbroken } from '../handed';
import { tidy } from '../writer';
import { CitesBeside, CitesList, useAfter } from './Cites';
import { useOnSheet, useSectionNotes } from './onSheet';

const BLANK_ITEM = { origin: 'manager', refs: [], why: null, check: null } as const;
export const newItem = (text = ''): ListItem => ({ id: newId(), text, ...BLANK_ITEM, refs: [] });

/** The purpose is a lede: larger, and lighter than a heading. */
export function useLede() {
  const { letters, locale } = useLook();
  return { as: 'name', weight: '400', style: { lineHeight: Math.round(letters('name').lineHeight * (locale === 'ar' ? 1.08 : 1.115)) } } as const;
}

interface LineProps {
  words: string;
  refs: readonly PlanRef[];
  notes: readonly LineNote[];
  /** The place that a way to this line leads to. */
  at?: string;
  item?: boolean;
  lede?: boolean;
  first?: boolean;
  /** Some of its words that are still open. */
  marked?: string | null;
  /** The line as it is typed over, in the place of its words. */
  typed?: ReactNode;
}

function Line({ words, refs, notes, at, item = false, lede = false, first = false, marked, typed }: LineProps) {
  const { c, letters, scale } = useLook();
  const { spot } = useOnSheet();
  const margin = useMargin();
  const after = useAfter();
  const large = useLede();
  const line = lede ? large.style.lineHeight : letters('body').lineHeight;
  return (
    <Noted ref={at ? spot(at) : undefined} role={item ? 'listitem' : undefined} notes={notes.map((n) => ({ at: line / 2, ...n }))} style={{ marginTop: first ? 0 : 8 }}>
      {item ? <View aria-hidden style={{ position: 'absolute', top: line / 2 - 1, start: 0, width: 8 * Math.min(scale, 1.4), height: 1.5, backgroundColor: c.control }} /> : null}
      <View style={{ paddingStart: item ? 18 * Math.min(scale, 1.4) : 0 }}>
        {typed ?? (
          <Words {...(lede ? large : null)} balance={false}>
            <OnInk words={unbroken(words)} of={marked} />
            {after(refs)}
          </Words>
        )}
        {typed && !margin ? (
          <View style={{ marginTop: 4 }}>
            <CitesList refs={refs} across />
          </View>
        ) : null}
      </View>
      <CitesBeside refs={refs} line={line} />
    </Noted>
  );
}

/** What stands where nothing is written. */
export function Unwritten() {
  const { locale } = useLook();
  return <Words tone="mute">{planPageWords(locale).sheet.empty}</Words>;
}

export function TextPart({ section, title, value, lede = false }: { section: string; title: string; value: TextSection; lede?: boolean }) {
  const { locale } = useLook();
  const { inPlace, desk, ask, marked } = useOnSheet();
  const { rest } = useSectionNotes([section], []);
  const large = useLede();
  const w = planPageWords(locale);
  return (
    <Line
      first
      lede={lede}
      words={value.text || w.sheet.empty}
      refs={value.refs}
      notes={rest}
      marked={marked(section, null)}
      typed={
        inPlace ? (
          <Typed
            label={interpolate(w.edit.text, { section: title })}
            value={value.text}
            onChange={(text) => desk.write(section, { ...value, text })}
            placeholder={w.sheet.write}
            most={LIMITS.text}
            landing={`line:${section}`}
            ask={ask?.section === section ? ask : null}
            marked={marked(section, null)}
            {...(lede ? large : null)}
          />
        ) : value.text ? undefined : (
          <Unwritten />
        )
      }
    />
  );
}

export function ListPart({ section, title, value }: { section: string; title: string; value: ListSection }) {
  const { locale } = useLook();
  const { inPlace, desk, ask, marked } = useOnSheet();
  const { gap } = useSheet();
  const land = useLanding();
  const w = planPageWords(locale);
  // A list with nothing in it has a line to begin in, which is kept once something is written there.
  const [begins] = useState(() => newItem());
  const items = value.items.length || !inPlace ? value.items : [begins];
  const { of, rest } = useSectionNotes([section], items.map((i) => i.id));
  const write = (next: ListItem[]) => desk.write(section, { block: 'list', items: next });
  if (!items.length) {
    return (
      <Noted notes={rest}>
        <Unwritten />
      </Noted>
    );
  }
  // What is said of the whole list stands level with its first line, and under the whole of it where there is no column.
  const beside = gap !== null;
  return (
    <Noted role="list" notes={beside ? [] : rest}>
      {items.map((item, i) => (
        <Line
          key={item.id}
          item
          first={i === 0}
          at={`entry:${item.id}`}
          words={item.text}
          refs={item.refs}
          notes={[...(beside && i === 0 ? rest : []), ...of(item.id)]}
          marked={marked(section, item.id)}
          typed={
            inPlace ? (
              <Typed
                label={interpolate(w.edit.line, { section: title, number: String(i + 1) })}
                value={item.text}
                onChange={(text) => write(items.map((x) => (x.id === item.id ? { ...x, text } : x)))}
                placeholder={w.sheet.write}
                most={LIMITS.item}
                landing={`line:${item.id}`}
                ask={ask?.section === section && ask.entryId === item.id ? ask : null}
                marked={marked(section, item.id)}
                onEnter={(before, after) => {
                  if (!before && !after) return;
                  const next = newItem(after);
                  write(items.flatMap((x) => (x.id === item.id ? [{ ...x, text: before }, next] : [x])));
                  land(`line:${next.id}`);
                }}
                onEmptied={() => {
                  if (items.length < 2) return;
                  write(items.filter((x) => x.id !== item.id));
                  land(`line:${(items[i - 1] ?? items[1]!).id}`);
                }}
                onLeave={() => {
                  if (item.text.trim() || !value.items.length) return;
                  write((tidy(value) as ListSection).items);
                }}
              />
            ) : undefined
          }
        />
      ))}
    </Noted>
  );
}
