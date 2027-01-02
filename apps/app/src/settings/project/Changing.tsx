import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { columnDate, formatDate, interpolate, isolateName, pluralise, settingsPageWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Act, Acts, Go, Loading, NotLoaded, NotSaved, usePlace, useLook, usePage, Words } from '../../kit';
import type { TextNode } from '../../kit';
import { Ground } from '../../kit/Ground';
import { errorCode } from '../../lib/trpc';
import { useSaving } from '../../lib/useSaving';
import { useWhatIfPlan } from '../../whatIf/data';
import { whatMoves, type Move, type Moves, type Trying } from './moves';

export interface ChangingProps {
  /** Its key on the page: the keyboard goes from what opened it to its name, and back. */
  place: string;
  name: string;
  note?: string;
  /** What is asked before it can be worked out. */
  children?: ReactNode;
  /** What is tried: none while something is missing. */
  trying: Trying | null;
  /** Whether the plan holds work that it could move. */
  planned: boolean;
  /** What is said where nothing moves. */
  still?: string;
  /** The one action, and why it can't be pressed yet. */
  act: string;
  notYet?: string | null;
  onSave: () => Promise<void>;
  onLeave: () => void;
}

/** A change that could move the plan, in the place it was asked for: what it is, what it moves, and then the one action. Nothing is saved before that. */
export function Changing({ place, name, note, children, trying, planned, still, act, notYet, onSave, onLeave }: ChangingProps) {
  const { locale } = useLook();
  const { moves: w, changedElsewhere } = settingsPageWords(locale);
  const { busy, error, save } = useSaving();
  const read = useWhatIfPlan();
  const plan = read.data?.plan;
  const asked = JSON.stringify(trying);
  const looks = trying !== null && planned;
  const found = useMemo(() => (plan && looks ? whatMoves(plan, trying) : null), [plan, asked, looks]);
  const { stood: moves, saves } = useStood(found);
  return (
    <Card place={place} name={name} note={note}>
      {children}
      {looks ? (
        plan && moves ? (
          <Moving moves={moves} today={plan.today} still={still ?? w.nothing} />
        ) : read.error ? (
          <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
        ) : (
          <Loading blocks={[{ kind: 'rows', count: 3 }]} />
        )
      ) : null}
      {error ? <NotSaved error={error} why={errorCode(error) === 'changedElsewhere' ? changedElsewhere : undefined} /> : null}
      <Acts>
        <Go waiting={busy} notYet={notYet} onPress={() => (looks && !moves ? undefined : save(saves(onSave)))}>
          {act}
        </Go>
        <Act onPress={onLeave} landing={place} leaves>
          {w.leave}
        </Act>
      </Acts>
    </Card>
  );
}

/** What a card goes by while it is open. The project says what was saved a while before the card closes, and until then it goes by what stood at the press; `saves` is its `onSave`. */
export function useStood<T>(now: T): { stood: T; saves: (save: () => Promise<void>) => () => Promise<void> } {
  const [press, setPress] = useState<{ stood: T } | null>(null);
  return {
    stood: press ? press.stood : now,
    saves: (save) => async () => {
      setPress({ stood: now });
      try {
        await save();
      } finally {
        setPress(null);
      }
    },
  };
}

/** The quiet card a change is made in. */
export function Card({ place, name, note, children }: { place: string; name: string; note?: string; children: ReactNode }) {
  const { layout } = useLook();
  const node = usePlace<TextNode>(place);
  const pad = layout === 'phone' ? 18 : 24;
  return (
    <Ground of="quiet" role="group" aria-label={name} style={{ gap: 20, padding: pad, marginVertical: 8, borderRadius: corners.card }}>
      <View>
        <Words weight="600" heading={3} landing ref={node}>
          {name}
        </Words>
        {note ? (
          <Words as="note" tone="mute" style={{ marginTop: 2 }}>
            {note}
          </Words>
        ) : null}
      </View>
      {children}
    </Ground>
  );
}

function useSay() {
  const { locale } = useLook();
  const { moves: w } = settingsPageWords(locale);
  return ({ rows, by, most, finish }: Moves): string | null => {
    const days = pluralise(locale, by < 0 ? w.soonerBy : w.laterBy, Math.abs(by));
    if (finish) return interpolate(w.finish, { date: formatDate(locale, finish, 'long'), days });
    if (!rows.length) return null;
    return pluralise(locale, most ? w.unlike : w.alike, rows.length, { days, ...(most ? { milestone: isolateName(locale, most.name) } : null) });
  };
}

function Moving({ moves, today, still }: { moves: Moves; today: string; still: string }) {
  const { locale } = useLook();
  const { moves: w } = settingsPageWords(locale);
  const say = useSay();
  return (
    <View role="status" style={{ gap: 14 }}>
      <View>
        <Words as="note" weight="600">
          {w.title}
        </Words>
        <Words style={{ marginTop: 2 }}>{say(moves) ?? still}</Words>
      </View>
      {moves.rows.length ? <Table rows={moves.rows} today={today} /> : null}
    </View>
  );
}

/** The width of a column of dates, and the least that leaves a name room before three of them. */
const DATE = 104;
const NAMES = 150;

/** Each milestone that moves: its date in the contract, where it lands now, and where it would. Where there is no room its name stands over its dates. */
function Table({ rows, today }: { rows: readonly Move[]; today: string }) {
  const { locale, c, scale } = useLook();
  const { width } = usePage();
  const { moves: w } = settingsPageWords(locale);
  const date = DATE * Math.max(1, scale);
  const beside = Math.min(width, 600) >= NAMES * scale + date * 3;
  const cell = beside ? { width: date } : { flex: 1, minWidth: 0 };
  const line = { borderTopWidth: 1, borderColor: c.hair } as const;
  const head = (words: string, end = true) => (
    <View role="columnheader" style={end ? cell : { flex: 1 }}>
      <Words as="small" tone="mute" align={beside && end ? 'end' : 'start'}>
        {words}
      </Words>
    </View>
  );
  return (
    <View role="table" aria-label={w.title}>
      <View role="row" style={{ flexDirection: 'row', gap: beside ? 0 : 10, paddingBottom: 6 }}>
        {beside ? head(w.milestone, false) : null}
        {head(w.contract)}
        {head(w.now)}
        {head(w.withIt)}
      </View>
      {rows.map((move) => {
        const dates = (
          <>
            <Dated style={cell} end={beside} words={columnDate(locale, today, move.due)} />
            <Dated style={cell} end={beside} words={columnDate(locale, today, { on: move.now })} />
            <Dated style={cell} end={beside} words={columnDate(locale, today, { on: move.then })} strong late={move.late ? pluralise(locale, w.late, move.late) : undefined} />
          </>
        );
        const name = (
          <Words weight="500" tight record>
            {move.name}
          </Words>
        );
        return beside ? (
          <View key={move.id} role="row" style={{ flexDirection: 'row', paddingVertical: 10, ...line }}>
            <View role="rowheader" style={{ flex: 1, minWidth: 0, paddingEnd: 12 }}>
              {name}
            </View>
            {dates}
          </View>
        ) : (
          <View key={move.id} role="row" style={{ paddingVertical: 10, gap: 4, ...line }}>
            <View role="rowheader">{name}</View>
            <View role="presentation" style={{ flexDirection: 'row', gap: 10 }}>
              {dates}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Dated({ words, late, strong = false, end, style }: { words: string; late?: string; strong?: boolean; end: boolean; style: object }) {
  const align = end ? 'end' : 'start';
  return (
    <View role="cell" style={style}>
      <Words as="note" weight={strong ? '600' : undefined} tone={late ? 'lateInk' : strong ? 'ink' : 'mute'} align={align} figures>
        {words}
      </Words>
      {late ? (
        <Words as="small" tone="lateInk" align={align}>
          {late}
        </Words>
      ) : null}
    </View>
  );
}
