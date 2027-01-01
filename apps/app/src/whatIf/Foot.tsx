import type { ReactNode } from 'react';
import { View } from 'react-native';
import { brings } from '@almodeer/domain';
import { corners } from '@almodeer/tokens';
import { Ground } from '../kit/Ground';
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
  const { w, base, busy, problem, keep, move, undo, putBack, letGo, request, moved, full, oldest } = page;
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
  /** A phone's one action is as wide as its place. */
  const across = phone && !fresh && !edited;
  const stale = option.state === 'kept' && kept?.stale ? w.fill(w.bar.stale, { date: w.long(kept.workedOutOn) }) : null;
  const undone = option.state === 'kept' && kept?.undone ? (kept.undone.by ? w.fill(w.bar.takenBack, { date: w.long(kept.undone.on), name: personName(locale, kept.undone.by) }) : w.fill(w.bar.takenBackOn, { date: w.long(kept.undone.on) })) : null;
  const other = does.applies ? (does.scope ? w.bar.scopeToo : null) : does.scope ? w.bar.scope : does.cost ? w.bar.cost : null;
  const state = fresh ? w.bar.fresh : edited ? w.bar.edited : (stale ?? undone);
  const note = [named ? w.bar.not : null, state, other ?? (phone ? null : w.bar.stays)].filter(Boolean).join(named ? '. ' : ' ');
  // The page's one loud action is for a change that brings something nearer to its day. One that brings nothing can still be moved, by a quieter button.
  const Move = option.dates && brings(option.dates, base) ? Go : Second;
  const act = stale ? (
    // What it showed was worked out on another plan, so it is worked out again before it can be moved.
    <Go landing={MOVE} wide={across} waiting={busy === 'keep'} onPress={() => void keep(option)}>
      {w.bar.again}
    </Go>
  ) : does.applies ? (
    <Move landing={MOVE} wide={across} waiting={busy === 'move'} onPress={() => void move(option)}>
      {tasks ? w.count(w.bar.move, tasks) : w.bar.put}
    </Move>
  ) : does.scope ? (
    <Move landing={MOVE} wide={across} waiting={busy === 'request'} onPress={() => void request(option)}>
      {w.bar.request}
    </Move>
  ) : (
    <Move landing={MOVE} wide={across} href="/plan/budget">
      {w.bar.budget}
    </Move>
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
      across={across}
      several={small !== null}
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

/** The bar itself. On a phone its actions have the tab bar's place, under one small line that says where the change stands. */
function Bar({ children, note, problem, across = false, several = false, acts }: { children: string; note: string | null; problem: string | null; across?: boolean; several?: boolean; acts: ReactNode }) {
  const { layout, float } = useLook();
  if (layout === 'phone')
    return (
      <View style={{ gap: 8 }}>
        {problem ? (
          <Ground of="raised" style={{ borderRadius: corners.choice, paddingHorizontal: 16, paddingBottom: 14, boxShadow: float }}>
            <NotSaved why={problem} />
          </Ground>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 8 }}>
            <Words as="small" weight="600" align="center">
              {children}
            </Words>
            {note ? (
              <Words as="small" tone="mute" align="center">
                {note}
              </Words>
            ) : null}
          </View>
        )}
        <View style={across ? null : { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>{acts}</View>
      </View>
    );
  return (
    <FootBar acts={acts} wordy={several}>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, paddingVertical: 4 }}>
        <Words weight="600" record={1}>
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
