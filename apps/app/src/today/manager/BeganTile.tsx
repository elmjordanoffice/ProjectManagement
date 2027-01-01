import { View } from 'react-native';
import { formatDate, isolate } from '@almodeer/i18n';
import { Act, LeadLine, Tile, useLook, Words } from '../../kit';
import type { Began } from '../../newProject/began';
import { useHowLong } from '../../newProject/howLong';
import { PAGE_HREF } from '../../shell/navOrder';
import { useDayPage } from '../day';
import { horizonOf } from '../hand/horizon';
import { Sky, type SkyDay } from '../hand/Sky';

/** Over the line and under it: less than on a calm day, since what needs the reader stands under it. */
const HIGH = { phone: { over: 196, under: 52 }, wide: { over: 208, under: 60 } } as const;

/** Once, as the project opens for whoever has just started it: how long it runs, over its line from its first day to its last. */
export function BeganTile({ of: { name, start, finish, on, open } }: { of: Began }) {
  const { layout, locale } = useLook();
  const { hand, today } = useDayPage();
  const howLong = useHowLong();
  const phone = layout === 'phone';
  const dates = [...(start ? [start] : []), ...on, finish].map((day) => ({ id: day, on: day, or: null, name: '', done: day === start && day <= today }));
  const line = horizonOf(dates, { is: 'asked', contract: finish }, today, start);
  if (!line) return null;
  const said = (day: string, tone: SkyDay['tone']): SkyDay => ({ id: day, on: day, words: formatDate(locale, day, 'short'), tone });
  return (
    <Tile size="full">
      <Sky
        begins
        line={line}
        said={hand.beganSaid(line.first, line.last)}
        days={[said(finish, 'ink'), ...(start ? [said(start, 'ink')] : []), ...on.map((day) => said(day, 'mute'))]}
        large={[finish, ...(start ? [start] : [])]}
        high={HIGH[phone ? 'phone' : 'wide']}
      >
        <View style={{ flexDirection: phone ? 'column' : 'row', justifyContent: 'space-between', alignItems: 'flex-start', columnGap: 40, rowGap: 10 }}>
          <View style={{ flexShrink: 1, gap: 8 }}>
            <LeadLine words={hand.beganRuns(start, finish)} />
            <Words tone="mute">{[isolate(name), start ? howLong(start, finish) : null].filter(Boolean).join(' · ')}</Words>
          </View>
          {open ? <Act href={PAGE_HREF.contract}>{hand.beganOpen(open)}</Act> : null}
        </View>
      </Sky>
    </Tile>
  );
}
