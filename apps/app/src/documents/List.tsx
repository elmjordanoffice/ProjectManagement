/** The same files as rows, for a person who knows the name and wants the date. What nobody has sent keeps its row, first. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { documentsPageWords, fileOn, pluralise, slipDay } from '@almodeer/i18n';
import { Act, Acts, HEARD, Heading, Lands, Target, useLook, useRest, Words, type Press } from '../kit';
import { Cover, FiledRow, NoCover } from '../kit/sheet';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, CaretUpIcon } from '../ui/icons';
import { domProps, web } from '../ui/web';
import { sorted, type Held, type SortBy } from './held';
import type { Gap } from './Top';
import type { Shelved } from './useShelf';

/** Rows before the rest are a press away. */
const MOST = 40;
const GAP = 20;

export interface ListProps {
  of: Shelved;
  files: readonly Held[];
  open: (f: Held) => Press | null;
  gaps: readonly Gap[];
  /** The one kind it holds, with the way back to all of them. */
  only?: { name: string; onAll: () => void } | null;
}

export function List({ of, files, open, gaps, only = null }: ListProps) {
  const { locale, layout, scale } = useLook();
  const w = documentsPageWords(locale);
  const at = { locale, today: of.today };
  const [sort, setSort] = useState<{ by: SortBy; up: boolean }>({ by: 'date', up: false });
  const [all, setAll] = useState(false);
  const rest = useRest();
  const rows = sorted(locale, files, sort.by, sort.up);
  const shown = all || rows.length <= MOST + 1 ? rows : rows.slice(0, MOST);
  const stateOf = (f: Held) => (f.toGo ? w.state[f.toGo] : (of.readingOf(f) ?? w.state[f.state]));
  const narrow = layout === 'phone' || scale >= 1.5;
  const press = (by: SortBy) => setSort({ by, up: sort.by === by ? !sort.up : by === 'name' });
  const more =
    shown.length < rows.length ? (
      <View style={{ marginTop: 16 }}>
        <Acts>
          <Act onPress={() => rest(`listed:${rows[shown.length]!.id}`, () => setAll(true))}>{pluralise(locale, w.rest, rows.length - shown.length)}</Act>
        </Acts>
      </View>
    ) : null;
  return (
    <View style={{ marginTop: layout === 'phone' ? 20 : 24 }}>
      {only ? (
        <View style={{ marginBottom: 8 }}>
          <Heading size="name" end={<Act small landing="files" onPress={only.onAll}>{w.filter.clear}</Act>}>
            {only.name}
          </Heading>
        </View>
      ) : null}
      {narrow ? (
        <View role="list" aria-label={only?.name ?? w.as.list}>
          {gaps.map((g, i) => (
            <Line key={g.key} first={!i} role="listitem">
              <FiledRow cover={(on) => <NoCover width={40} strong={on} />} name={g.words} notes={[w.page.missing]} to={g.onPress ? { onPress: g.onPress } : null} />
            </Line>
          ))}
          {shown.map((f, i) => (
            <Line key={f.id} landing={`listed:${f.id}`} first={!i && !gaps.length} role="listitem">
              <FiledRow cover={() => <Cover {...of.cover(f)} photo={f.photo} width={40} />} name={f.name} record={f.record} notes={[...(f.about ? [f.about] : []), [...(f.name.startsWith(f.what) ? [] : [f.what]), of.readingOf(f) ?? (f.toGo ? w.state[f.toGo] : fileOn(at, f.state, f.on))].join(locale === 'ar' ? '، ' : ', ')]} to={open(f)} />
            </Line>
          ))}
        </View>
      ) : (
        <View role="table" aria-label={only?.name ?? w.as.list}>
          <View role="row" style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Head words={w.columns.name} style={NAME} sort={sort.by === 'name' ? sort.up : null} onPress={() => press('name')} />
            <Head words={w.columns.what} style={WHAT} />
            <Head words={w.columns.state} style={STATE} />
            <Head words={w.columns.date} style={DATE} sort={sort.by === 'date' ? sort.up : null} onPress={() => press('date')} />
          </View>
          {gaps.map((g) => (
            <TableRow key={g.key} cover={<NoCover width={28} />} name={g.words} what={w.what.annex} state={w.page.missing} strong date="" to={g.onPress ? { onPress: g.onPress } : null} said={g.said} />
          ))}
          {shown.map((f) => (
            <TableRow key={f.id} landing={`listed:${f.id}`} cover={<Cover {...of.cover(f)} photo={f.photo} width={28} />} name={f.name} record={f.record} about={f.about} what={f.what} state={stateOf(f)} date={slipDay(at, f.on, true)} to={open(f)} />
          ))}
        </View>
      )}
      {more}
    </View>
  );
}

const NAME = { flex: 1.9, minWidth: 0 };
const WHAT = { flex: 0.8, minWidth: 0 };
const STATE = { flex: 1, minWidth: 0 };
const DATE = { flex: 1.05, minWidth: 0 };

function Line({ first, role, landing, children }: { first: boolean; role: 'listitem'; landing?: string; children: ReactNode }) {
  const { c } = useLook();
  return (
    <Lands at={landing} role={role} style={first ? null : { borderTopWidth: 1, borderTopColor: c.hair }}>
      {children}
    </Lands>
  );
}

/** A column's name. What it can be put in order by is pressed, and says which way it goes. */
function Head({ words, style, sort, onPress }: { words: string; style: object; sort?: boolean | null; onPress?: () => void }) {
  const { c, layout } = useLook();
  const said = (
    <Words as="small" tone={sort === null || sort === undefined ? 'mute' : 'ink'} style={onPress ? [{ textDecorationLine: 'underline' }, web({ textUnderlineOffset: '4px' })] : null}>
      {words}
    </Words>
  );
  return (
    <View role="columnheader" {...domProps({ 'aria-sort': onPress ? (sort === null || sort === undefined ? 'none' : sort ? 'ascending' : 'descending') : undefined })} style={[style, { paddingEnd: GAP }]}>
      {onPress ? (
        <Target to={{ onPress }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', minHeight: layout === 'desktop' ? 36 : 44 }}>
          {said}
          {sort === null || sort === undefined ? null : <Icon icon={sort ? CaretUpIcon : CaretDownIcon} weight="bold" size={12} color={c.ink} />}
        </Target>
      ) : (
        said
      )}
    </View>
  );
}

function TableRow({ cover, name, record = false, about = null, what, state, strong = false, date, to, said, landing }: { cover: ReactNode; name: string; record?: boolean; about?: string | null; what: string; state: string; strong?: boolean; date: string; to: Press | null; said?: string; landing?: string }) {
  const { c } = useLook();
  const words = (on: boolean) => (
    <Words weight="600" tight record={record} balance={false} style={on ? { textDecorationLine: 'underline' } : null}>
      {name}
    </Words>
  );
  const note = (text: string, style: object, ink = false) => (
    <View role="cell" style={[style, { paddingEnd: GAP }]}>
      <Words as="note" tone={ink ? 'ink' : 'mute'} weight={ink ? '600' : '400'}>
        {text}
      </Words>
    </View>
  );
  return (
    <Lands at={landing} role="row" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.hair }}>
      <View role="cell" style={[NAME, { flexDirection: 'row', alignItems: 'center', gap: 16, paddingEnd: GAP }]}>
        {cover}
        <View style={{ flex: 1, minWidth: 0 }}>
          {to ? (
            <Target to={to} aria-label={said}>
              {({ hovered }) => words(hovered)}
            </Target>
          ) : (
            words(false)
          )}
          {about ? (
            <Words as="note" tone="mute">
              {about}
            </Words>
          ) : null}
        </View>
      </View>
      {note(what, WHAT)}
      {note(state, STATE, strong)}
      {date ? note(date, DATE) : (
        <View role="cell" style={[DATE, { paddingEnd: GAP }]}>
          <Words style={HEARD}>{state}</Words>
        </View>
      )}
    </Lands>
  );
}
