import type { ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber, layMoves } from '@almodeer/charts';
import { formOf } from '@almodeer/tokens';
import type { Span } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Act, Acts } from '../../kit/parts/Buttons';
import { Words } from '../../kit/Words';
import { Icon } from '../../ui/Icon';
import { ArrowRightIcon } from '../../ui/icons';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { DrawnList, MovingWorkListProps, MovingWorkProps } from './contract';
import { DateEnd, monthOf, placed, useAxisWords, useChainWords, useNames, useWorkRoom } from './shared';

const stretch = ([from, to]: Span) => [dayNumber(from), dayNumber(to)] as const;

/** Unfinished work planned before today and where it goes, and under it what that does to go-live. */
export function MovingWork({ today, rows, follow, goLive, way, onList }: MovingWorkProps) {
  const { c, layout, locale } = useLook();
  const say = useChainWords(today);
  const phone = layout === 'phone';
  const roomOf = useWorkRoom();
  const axis = useAxisWords(today);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const data = {
    today: dayNumber(today),
    rows: rows.map((r) => ({ id: r.id, planned: stretch(r.planned), moves: stretch(r.moves), milestone: !!r.milestone, drives: r.drives })),
    monthName: monthOf(locale),
  };
  const past = (day: string) => (goLive ? dayNumber(goLive.to) - dayNumber(day) : 0);
  const after = goLive && say.afterContract(past(goLive.due.on), goLive.due.or ? past(goLive.due.or) : undefined, phone);

  return (
    <View style={{ alignSelf: 'stretch' }}>
      <Drawing
        said={say.movesSaid(rows.length)}
        draw={(room) => {
          const laid = layMoves(roomOf(room), data);
          const over = formOf('moves', room.width, room.scale) === 0;
          const words = (key: string): ReactNode => {
            if (key === 'more') {
              const more = say.moreTasks(laid.left);
              return (
                <Act small said={more.said} onPress={onList}>
                  {more.words}
                </Act>
              );
            }
            const row = key.startsWith('name:') ? byId.get(key.slice(5)) : undefined;
            if (!row) return axis(key);
            return (
              <Words as={over ? 'small' : 'note'} record>
                {row.name}
              </Words>
            );
          };
          return { height: laid.height, under: <Shapes of={laid.under} />, over: <Shapes of={laid.over} />, labels: placed(laid.places, words) };
        }}
      />
      {goLive && after ? (
        <View style={{ marginTop: phone ? 8 : 14 }}>
          <Words as="note" tone="mute" balance>
            {say.movesGoLive(follow, phone)}
          </Words>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 }}>
            <Words as="name" piece>
              {say.date(goLive.from)}
            </Words>
            <Icon icon={ArrowRightIcon} size={14} weight="bold" color={c.mute} directional />
            <Words as="name" piece>
              {say.date(goLive.to)}
            </Words>
            <Words as="note" weight="600" tone={after.late ? 'lateInk' : 'mute'}>
              {after.words}
            </Words>
            {way && phone ? <View style={{ marginVertical: -11 }}>{way}</View> : null}
          </View>
          {way && !phone ? <Acts>{way}</Acts> : null}
        </View>
      ) : null}
    </View>
  );
}

/** The work that moves as a list: when each task finishes once it has moved, and when it does now. */
export function useMovingWorkList({ today, rows, following }: MovingWorkListProps): DrawnList {
  const say = useChainWords(today);
  const namesOf = useNames();
  const group = (id: string, title: string, of: MovingWorkListProps['rows']) => ({
    id,
    title,
    items: of.map((r) => ({
      id: r.id,
      name: r.name,
      note: namesOf(r.who),
      end: <DateEnd on={say.date(r.moves[1], true)} lines={[{ words: say.now(r.planned[1]) }]} />,
      ...(r.open ? { open: r.open } : {}),
    })),
  });
  return {
    title: say.lists.moves(rows.length + following.length),
    note: say.lists.movesNote,
    groups: [group('before', say.lists.before, rows), group('following', say.lists.following, following)].filter((g) => g.items.length > 0),
  };
}
