import { useContext, useMemo, useState, type ComponentRef, type RefObject } from 'react';
import { View } from 'react-native';
import { PageInFrameContext, useTabBarTop } from '../kit/frame/room';
import { STUCK } from '../kit/frame/Stuck';
import { useLook } from '../kit/look';
import { useCalendar } from '../plan/data';
import { web } from '../ui/web';
import { Bubble } from './bubble';
import { stepsFrom } from './carry';
import { DateBubble } from './DateBubble';
import { LARGE } from './layout';
import { byItsEnd, canPull } from './pull';
import { SlideStyle } from './SlideStyle';
import { useFaces } from './type';
import type { SchedulePage } from './useSchedule';
import { useSlide } from './useSlide';

/** What the bar that answers takes over the tabs, with the paper that fades over it and another line of the row's own: all it says is in it once the row is let go. With large text it says less while a row is held. */
const ANSWER = 288;
const BRIEF = 150;

/** On a phone's list a row is held, slid to its new day and let go: its day over the thumb, and the row off the paper. */
export function Slide({ page, area }: { page: SchedulePage; area: RefObject<ComponentRef<typeof View> | null> }) {
  const { c, float, rtl, still, firm, scale } = useLook();
  const { snapshot, reading, every, pulling } = page;
  const calendar = useCalendar(snapshot)!;
  const faces = useFaces();
  const { covered, inset, away } = useContext(PageInFrameContext);
  const tabs = useTabBarTop();
  const [bubble] = useState(() => new Bubble());
  const on = useMemo(() => ({ snapshot, calendar, reading }), [snapshot, calendar, reading]);
  useSlide(area, {
    on,
    rtl,
    still,
    bubble,
    bubbleHeight: 56 * scale,
    head: () => covered - Math.min(away?.get() ?? 0, Math.max(0, covered - inset)) + STUCK,
    foot: tabs + (scale < LARGE ? ANSWER : BRIEF) * scale,
    hangs: (id) => new Set(stepsFrom(id, snapshot.links).keys()),
    takes: (id) => {
      const row = every.find(({ task }) => task.id === id);
      if (!row || row.phase) return undefined;
      return canPull(row.task) ? (byItsEnd(row.task, reading) ? 'length' : 'start') : null;
    },
    onPull: page.setPull,
    onDrop: page.drop,
    onHold: page.hold,
  });
  return (
    <>
      <SlideStyle raised={c.raised} shadow={`0 0 0 1px ${c.hair}, ${float}`} still={still} firm={firm} />
      <View pointerEvents="none" style={[{ zIndex: 9 }, web({ position: 'fixed', inset: 0 })]}>
        {pulling?.told ? <DateBubble key={pulling.told.id} told={pulling.told} faces={faces} bubble={bubble} /> : null}
      </View>
    </>
  );
}
