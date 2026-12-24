import { useState } from 'react';
import { View } from 'react-native';
import { interpolate, slipDay, stagesPageWords } from '@almodeer/i18n';
import { Act, Rows, Second, Tile, TileActs, useLook, Words } from '../kit';
import { CheckRow } from './CheckRow';
import { inOrder, itemsOf } from './compose';
import { Moved, type Onward } from './Onward';
import { useRows, type ChecksOf } from './useRows';

export interface CheckListProps extends ChecksOf {
  /** Its heading, where nothing over the tile names the stage. */
  name?: string | undefined;
  /** The check that stands on a tile of its own. */
  but?: string | undefined;
  /** On another stage's page the way to move the project to it stands at the list's end. */
  onward?: Onward | undefined;
}

/** What one stage is for, and its checks: the open ones first, each with what would settle it. */
export function CheckList({ name, but, onward, ...of }: CheckListProps) {
  const { locale, m } = useLook();
  const w = stagesPageWords(locale);
  const { seen, checks, shown } = of;
  const items = itemsOf(checks, shown);
  // The order it was opened in, so a check stays under the hand that marked it.
  const [before] = useState(() => inOrder(items, []).map(({ key }) => key));
  const [leaving, setLeaving] = useState(false);
  const rowOf = useRows(of);
  const canMark = checks.canMark && !seen.archivedOn;
  const canLeave = canMark && items.some((item) => item.status === 'ready' && !checks.marks.some(({ key }) => key === item.key));
  const rows = inOrder(items, before).filter(({ key }) => key !== but);
  return (
    <Tile size="full" name={name} under={name ? w.aims[shown] : undefined}>
      {name ? null : <Words tone="mute">{w.aims[shown]}</Words>}
      {rows.length ? (
        <Rows label={m.stages[shown]}>
          {rows.map((item) => (
            <CheckRow key={item.key} {...rowOf(item, leaving)} />
          ))}
        </Rows>
      ) : null}
      {onward?.move ? (
        <TileActs>
          <Second {...onward.move}>{onward.move.words}</Second>
        </TileActs>
      ) : null}
      {onward ? <Moved of={onward} /> : null}
      <View style={{ marginTop: 14, gap: 6 }}>
        {canLeave ? (
          <Act small on={leaving} onPress={() => setLeaving(!leaving)}>
            {w.leave}
          </Act>
        ) : null}
        <Words as="small" weight="400" tone="mute" style={{ maxWidth: 760 }}>
          {seen.archivedOn ? interpolate(w.archived, { date: slipDay({ locale, today: seen.today }, seen.archivedOn) }) : canMark ? w.foot : w.footOthers}
        </Words>
      </View>
    </Tile>
  );
}
