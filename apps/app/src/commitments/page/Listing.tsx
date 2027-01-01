import { interpolate, type CommitmentPageWords, type WaitWords } from '@almodeer/i18n';
import { CAUSE_GROUPS, type CauseGroup } from '@almodeer/domain';
import { Fragment, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Face, Stone } from '../../drawings';
import { Act, FullTable, useLook, Words, type Column } from '../../kit';
import { usePage } from '../../kit/Page';
import type { TableGroup } from '../../kit/parts/contract';
import { dueDay } from '../../today/due';
import { Say } from './Say';
import { comma, isShown, landsLate, listLines, listState, type Piece, type Shown } from './view';

interface ListingProps {
  w: CommitmentPageWords;
  t: WaitWords;
  /** What the filters leave, in no order. */
  kept: readonly Piece[];
  show: Shown;
  onOpen: (id: string) => void;
  fromToday: string;
  /** The way back from filters that leave nothing. */
  onClear: () => void;
}

/** The height of a line in the column of state: the stone stands in the middle of the first. */
const LINE = 20;
const GROUPS: readonly CauseGroup[] = CAUSE_GROUPS;

/** What comes first in a group: whatever is due first, so of late work the latest, as Today and the two lists have it; and of what was kept the last. */
const orderOf = (key: CauseGroup) => (a: Piece, b: Piece) => (key === 'kept' ? (b.doneOn ?? b.due).localeCompare(a.doneOn ?? a.due) : a.due.localeCompare(b.due)) || a.row - b.row;
/** What its owner last said, how long ago, and to whom, where somebody wrote it down for them. */
const saidOf = (w: CommitmentPageWords, c: Piece) => (c.word ? [w.word(c.word.confidence, c.word.on), c.word.toldTo ? interpolate(w.toldBy, { name: w.name(c.word.toldTo) }) : null].filter(Boolean).join(comma(w)) : null);
/** How many wait for it, where that matters: something is wrong with it. */
const heldBy = (t: WaitWords, c: Piece) => (c.downstream > 0 && (c.state === 'late' || c.state === 'risk') ? t.held(c.downstream) : null);

/** Every commitment, by why it stands where it does: late with nothing before it, held up by earlier work, at risk, not due yet, kept. */
export function Listing({ w, t, kept, show, onOpen, fromToday, onClear }: ListingProps) {
  const { layout, scale } = useLook();
  // Where the page is narrow, what is wrong with each stands right after its name, and whose it is gives way.
  const narrow = layout !== 'phone' && !usePage().wide;
  const phone = layout === 'phone';
  const [folded, setFolded] = useState<Partial<Record<CauseGroup, boolean>>>({});
  const rows = useMemo(() => kept.filter((c) => isShown(c, show)), [kept, show]);
  const groups = useMemo(
    () =>
      GROUPS.flatMap((key): TableGroup<Piece>[] => {
        const own = rows.filter((c) => c.group === key).sort(orderOf(key));
        if (own.length === 0) return [];
        const folds = show === 'all' && (key === 'open' || key === 'kept');
        // What was kept stands folded behind the rest, unless it is all there is.
        const isFolded = folded[key] ?? (key === 'kept' && own.length < rows.length);
        const past = key === 'open' ? w.landAfter(own.filter((c) => landsLate(w, c) !== null).length, own.length) : null;
        return [
          {
            id: key,
            name: w.groups[key],
            rows: own,
            ...(folds ? { fold: { open: !isFolded, onFold: () => setFolded((was) => ({ ...was, [key]: !isFolded })) } } : null),
            ...(past
              ? {
                  end: (
                    <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'flex-start' : 'center', columnGap: 16 }}>
                      <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
                        {past}
                      </Words>
                      <Act small href={fromToday}>
                        {w.fromToday}
                      </Act>
                    </View>
                  ),
                }
              : null),
          },
        ];
      }),
    [rows, show, folded, w, phone, fromToday],
  );
  const words = rows.some((c) => c.word);
  const columns = useMemo(() => {
    const state = (c: Piece) => {
      const { first, under } = listState(w, c);
      // There is no room there for whom it is owed to beside its owner.
      const more = [heldBy(t, c), narrow ? t.owedTo(c.owedToName) : null].filter((line) => line !== null);
      return (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ width: 14, height: LINE * scale, alignItems: 'center', justifyContent: 'center' }}>
            <Stone state={c.state} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Words as="note" balance>
              <Say of={[first]} />
            </Words>
            {under.map((line, i) => (
              <Words key={i} as="note" balance>
                <Say of={line} />
              </Words>
            ))}
            {more.map((line) => (
              <Words key={line} as="note" tone="mute" balance>
                {line}
              </Words>
            ))}
          </View>
        </View>
      );
    };
    const due = (c: Piece) => {
      if (c.owesNoDay) return '';
      if (!c.off || c.otherDue) return w.due(dueDay(c));
      return (
        <>
          <Words as="note" figures align="end">
            {w.day(c.off.on)}
          </Words>
          <Words as="note" tone="mute" align="end" balance>
            {w.workingBy(c.off)}
          </Words>
        </>
      );
    };
    const lands = (c: Piece) => {
      const past = c.lands ? landsLate(w, c) : null;
      return c.lands ? (
        <>
          <Words as="note" figures align="end">
            {w.day(c.lands)}
          </Words>
          {past ? (
            <Words as="note" weight="600" tone="lateInk" align="end" balance>
              {past}
            </Words>
          ) : null}
        </>
      ) : (
        ''
      );
    };
    const all: Record<string, Column<Piece>> = {
      name: { id: 'name', title: w.list.name, width: 'rest', cell: (c) => c.name, sort: (c) => c.name },
      owner: {
        id: 'owner',
        title: w.list.owner,
        width: narrow ? 100 : 196,
        sort: (c) => c.owners[0]?.name ?? null,
        cell: (c) => {
          const called = c.owners.length === 0 ? w.nobody : narrow ? null : c.owners.length > 1 ? c.owners.map((p) => w.first(p.name)).join(comma(w)) : w.name(c.owners[0]!.name);
          const owed = narrow ? null : t.owedTo(c.owedToName);
          return (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {c.owners.length > 0 ? (
                <View style={{ flexDirection: 'row', gap: 4 }}>
                  {c.owners.slice(0, 2).map((p) => (
                    <Face key={p.id} size="small" initials={p.initials} side={p.side} />
                  ))}
                </View>
              ) : null}
              <View style={{ flexShrink: 1 }}>
                {called ? (
                  <Words as="note" tone={c.owners.length > 0 ? 'ink' : 'mute'}>
                    {called}
                  </Words>
                ) : null}
                {owed ? (
                  <Words as="note" tone="mute">
                    {owed}
                  </Words>
                ) : null}
              </View>
            </View>
          );
        },
      },
      due: { id: 'due', title: w.list.due, width: 116, end: true, sort: (c) => c.due, cell: due },
      lands: { id: 'lands', title: w.list.lands, width: 116, end: true, sort: (c) => c.lands, cell: lands },
      state: { id: 'state', title: w.list.state, width: narrow ? 244 : 264, sort: (c) => ({ late: 0, risk: 1, open: 2, forecast: 2, none: 2, done: 3 })[c.state] * 10_000 - c.lateBy, cell: state },
      word: {
        id: 'word',
        title: w.list.word,
        width: 174,
        sort: (c) => c.word?.on ?? null,
        cell: (c) =>
          c.word ? (
            <Words as="note" tone={c.word.stale ? 'mute' : 'ink'}>
              {saidOf(w, c)}
            </Words>
          ) : (
            ''
          ),
      },
    };
    const order = narrow ? ['name', 'state', 'due', 'lands', 'owner', 'word'] : ['name', 'owner', 'due', 'lands', 'state', 'word'];
    return order.filter((id) => id !== 'word' || words).map((id) => all[id]!);
  }, [w, t, narrow, words, scale]);
  if (rows.length === 0)
    return (
      <View style={{ paddingTop: 24 }}>
        <Words tone="mute">{w.filter.none}</Words>
        <Act small onPress={onClear}>
          {w.filters.all}
        </Act>
      </View>
    );
  return (
    <FullTable
      label={w.list.label}
      columns={columns}
      rows={rows}
      groups={groups}
      idOf={(c) => c.id}
      onOpen={(c) => onOpen(c.id)}
      foot={
        rows.some((c) => landsLate(w, c)) ? (
          <Words as="small" tone="mute" style={{ marginTop: 10 }}>
            {w.basisOfDays}
          </Words>
        ) : null
      }
      entry={(c) => ({
        face: <Face size="small" side={c.owners[0]?.side ?? 'none'} {...(c.owners[0] ? { initials: c.owners[0].initials } : null)} />,
        note: (
          <>
            {listLines(w, c).map((line, i) => (
              <Fragment key={i}>
                {i ? '\n' : null}
                <Say of={line} />
              </Fragment>
            ))}
            {[heldBy(t, c), t.owedTo(c.owedToName)].map((line) => (line ? <Words key={line} tone="mute">{`\n${line}`}</Words> : null))}
            {c.word ? <Words tone="mute">{`\n${w.list.word}: ${saidOf(w, c)}`}</Words> : null}
          </>
        ),
      })}
    />
  );
}
