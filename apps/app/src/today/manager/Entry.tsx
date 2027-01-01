import type { Matter } from '@almodeer/domain';
import { interpolate, riskPageWords } from '@almodeer/i18n';
import { useLook, Words, type SecondProps } from '../../kit';
import { useKeptPress } from '../../lib/useKeptPress';
import { useEntry, useMessageDates, type Entry } from '../../registers/data';
import { reviewAfter, told } from '../../registers/log/view';
import { ENTRY_PLACE, registerHref } from '../../registers/registerHref';
import { faceOf } from '../faces';
import { useDayPage } from '../day';
import { NewDay } from './NewDay';
import { RecordTile, type Placed } from './Record';

type EntryMatter = Extract<Matter, { kind: 'entry' }>;
type Kind = EntryMatter['entry']['kind'];

/** What says that it is over, for each kind: its own page's answers (registers/log/view.ts), without a dependency that is dropped, which is weighed there. */
const ENDS = { risk: ['happened', 'closed'], issue: ['resolved'], dependency: ['met'] } as const satisfies Record<Kind, readonly string[]>;
type End = (typeof ENDS)[Kind][number];

/** Another side waits for it on us, so the words are theirs. */
const isTheirs = (e: Entry | undefined) => (e?.fields as { direction?: string } | undefined)?.direction === 'they_wait';

/** What can be done about an entry past its day: it is over, or it goes on and is looked at again on another day. */
function useEntryActs({ key, entry: { entryId, kind, title } }: EntryMatter) {
  const { locale, m } = useLook();
  const { acts, hand, open, shut, today, visit } = useDayPage();
  const read = useEntry(entryId);
  const e = read.data?.entry;
  // The next progress report says when a risk is looked at again, as on its own page.
  const report = useMessageDates(kind === 'risk').data?.nextReport ?? null;
  const w = riskPageWords(locale, today);
  const taps = m.registerPages.tap;
  const { busy, chosen } = visit.of(key);
  const next = e && kind === 'risk' ? reviewAfter(e, report, today) : null;
  const theirs = isTheirs(e);
  const words: Record<End, string> = { happened: taps.happened, closed: taps.closed, resolved: taps.resolved, met: theirs ? hand.entry.given : taps.met };
  /** It isn't over. A risk is then reviewed, which its page keeps; the day of the others moves, and can be put back. */
  const goesOn = async (on: string) => {
    if (!e) return;
    const move = kind === 'risk' ? () => acts.reviewEntry(e, on) : acts.moveEntry(e, on);
    await visit.act(
      key,
      async () => {
        const undo = await move();
        shut();
        return { words: hand.goesOn(kind, on, title), ...(undo ? { undo } : {}) };
      },
      'on',
    );
  };
  const ends = (one: Entry, end: End) => {
    const finish = acts.endEntry(one, end);
    void visit.act(key, async () => ({ words: hand.ended(end === 'met' && theirs ? 'given' : end, title), undo: await finish() }), end);
  };
  const { kept, press } = useKeptPress<Entry, End | 'on'>(e, read.isError, (id, one) => (id !== 'on' ? ends(one, id) : next ? void goesOn(next) : open({ newDay: key })));
  const does = (id: End | 'on', children: string): SecondProps => ({ children, onPress: () => press(id), waiting: kept === id || (busy && chosen === id), landing: key });
  const on = does('on', kind === 'risk' ? taps.stillLikely : hand.entry.goesOn[kind]);
  const over = (end: End) => does(end, words[end]);
  const all = kind === 'risk' ? [on, ...ENDS.risk.map(over)] : [...ENDS[kind].map(over), on];
  // Where it can't be read, its own page says why.
  return { e, w, next, theirs, goesOn, acts: read.isError && !e ? [] : all };
}

/** A risk, an issue or a dependency past its day: whether it is over is said here, or when it is looked at again. */
export function EntryTile({ matter, place }: { matter: EntryMatter; place: Placed }) {
  const { go, me, over, say, visit } = useDayPage();
  const { entryId, kind } = matter.entry;
  const { e, w, next, theirs, acts } = useEntryActs(matter);
  const { error } = visit.of(matter.key);
  const inPanel = over !== null && typeof over === 'object' && 'newDay' in over;
  const known = e && (kind === 'dependency' ? w.waitsOn(theirs ? 'they_wait' : 'we_wait', e.onPerson?.name ?? null) : told(e, kind === 'risk' ? 'response' : 'action'));
  return (
    <RecordTile
      matter={matter}
      place={place}
      acts={acts}
      record={{ ...go({ href: registerHref(ENTRY_PLACE[kind], entryId) }), words: say.matter.openEntry[kind] }}
      error={inPanel ? null : error}
      behind={e?.owner ? { people: [faceOf({ name: e.owner.name, side: 'internal' }, me)], more: 0, words: w.ownerOf(e.owner.name) } : undefined}
    >
      {known ? (
        <Words tone="mute" record={kind === 'dependency' ? undefined : 'longer'} style={{ marginTop: 6 }}>
          {known}
        </Words>
      ) : null}
      {next ? (
        <Words as="note" tone="mute" style={{ marginTop: 6 }}>
          {interpolate(w.stillMoves, { date: w.day(next) })}
        </Words>
      ) : null}
    </RecordTile>
  );
}

/** When it is looked at again, or needed by. */
export function EntryDay({ matter }: { matter: EntryMatter }) {
  const { goesOn, w, theirs } = useEntryActs(matter);
  const { kind, title } = matter.entry;
  return <NewDay of={matter.key} asks={kind !== 'dependency' ? w.stillAsks : theirs ? w.date.give : w.date.need} about={title} onGive={goesOn} />;
}
