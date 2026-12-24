import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useLook } from '../kit/look';
import { Act, FootBar, Go, NotSaved, Second } from '../kit/parts';
import { Words } from '../kit/Words';
import { personName } from '../plan/format';
import { doesWhat, type Option, type WhatIf } from './useWhatIf';

export const MOVE = 'what-if-move';
export const UNDO = 'what-if-undo';

/**
 * What stands between a change and the plan: that it isn't in it, whether it is kept, and the one action that puts it
 * there. Once it is in, how many tasks moved, and the way back.
 */
export function Foot({ page, option, named = false, onDelete }: { page: WhatIf; option: Option; /** Side by side, it says which one it moves. */ named?: boolean; onDelete: (option: Option) => void }) {
  const { w, busy, problem, keep, move, undo, putBack, letGo, request, moved, full, oldest } = page;
  const { layout, locale } = useLook();
  const phone = layout === 'phone';
  const does = doesWhat(option);
  const tasks = option.dates?.moved.length ?? 0;
  const { record, kept } = option;

  if (option.state === 'moved') {
    const now = option.id ? moved[option.id] : undefined;
    const by = record?.applied;
    const who = by ? (by.by ? w.fill(w.bar.movedBy, { date: w.long(by.on), name: personName(locale, by.by) }) : w.fill(w.bar.movedOn, { date: w.long(by.on) })) : null;
    return (
      <Bar
        note={problem ? null : who}
        problem={problem}
        acts={
          <Act landing={UNDO} onPress={() => void undo(option)}>
            {w.bar.undo}
          </Act>
        }
      >
        {now ? w.count(phone ? w.bar.movedShort : w.bar.moved, now.tasks) : w.bar.placed}
      </Bar>
    );
  }

  const fresh = option.state === 'fresh';
  if (fresh && full && oldest)
    return (
      <Bar note={w.named(w.trying.tooMany, oldest.name)} problem={problem} acts={<Second onPress={() => onDelete(oldest)}>{w.menu.delete}</Second>}>
        {w.bar.not}
      </Bar>
    );
  const edited = option.state === 'edited';
  const stale = option.state === 'kept' && kept?.stale ? w.fill(w.bar.stale, { date: w.long(kept.workedOutOn) }) : null;
  const undone = option.state === 'kept' && kept?.undone ? (kept.undone.by ? w.fill(w.bar.takenBack, { date: w.long(kept.undone.on), name: personName(locale, kept.undone.by) }) : w.fill(w.bar.takenBackOn, { date: w.long(kept.undone.on) })) : null;
  const other = does.applies ? (does.scope ? w.bar.scopeToo : null) : does.scope ? w.bar.scope : does.cost ? w.bar.cost : null;
  const state = fresh ? w.bar.fresh : edited ? w.bar.edited : (stale ?? undone);
  const note = [named ? w.bar.not : null, state, other ?? (phone ? null : w.bar.stays)].filter(Boolean).join(named ? '. ' : ' ');
  const act = stale ? (
    // What it showed was worked out on another plan, so it is worked out again before it can be moved.
    <Go landing={MOVE} waiting={busy === 'keep'} onPress={() => void keep(option)}>
      {w.bar.again}
    </Go>
  ) : does.applies ? (
    <Go landing={MOVE} waiting={busy === 'move'} onPress={() => void move(option)}>
      {tasks ? w.count(w.bar.move, tasks) : w.bar.put}
    </Go>
  ) : does.scope ? (
    <Go landing={MOVE} waiting={busy === 'request'} onPress={() => void request(option)}>
      {w.bar.request}
    </Go>
  ) : (
    <Go landing={MOVE} href="/plan/budget">
      {w.bar.budget}
    </Go>
  );
  const small = fresh ? (
    <>
      {phone ? null : <Act small onPress={() => letGo(option)}>{w.bar.drop}</Act>}
      <Second waiting={busy === 'keep'} onPress={() => void keep(option)}>
        {w.bar.keep}
      </Second>
    </>
  ) : edited ? (
    <>
      {phone ? null : <Act small onPress={() => putBack(option)}>{w.bar.back}</Act>}
      <Second waiting={busy === 'keep'} onPress={() => void keep(option)}>
        {w.bar.keep}
      </Second>
    </>
  ) : null;
  return (
    <Bar
      note={note}
      problem={problem}
      acts={
        <>
          {small}
          {act}
        </>
      }
    >
      {named ? option.name : w.bar.not}
    </Bar>
  );
}

/** The bar itself: on a phone it says one thing, over its actions where there are two. */
function Bar({ children, note, problem, acts }: { children: string; note: string | null; problem: string | null; acts: ReactNode }) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  return (
    <FootBar acts={acts}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: phone ? 100 : 0, minWidth: 0, paddingVertical: 4 }}>
        <Words weight="600" record={phone ? undefined : 1}>
          {children}
        </Words>
        {problem ? (
          <NotSaved why={problem} />
        ) : note ? (
          <Words as="note" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
    </FootBar>
  );
}
