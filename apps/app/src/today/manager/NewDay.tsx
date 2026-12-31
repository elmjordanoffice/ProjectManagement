import { useState } from 'react';
import { calendarOf, lastDay } from '../../commitments/page/useSayWhen';
import { DayRuler } from '../../drawings';
import { Acts, Go, NotSaved, Panel, useLook, Words } from '../../kit';
import { useDayPage } from '../day';

const EVERY_DAY = { isWorkday: () => true };

interface NewDayProps {
  /** The matter it is a day for. */
  of: string;
  /** What is asked, and of which record. */
  asks: string;
  about: string;
  /** A day that is likely, shown as the panel opens. */
  likely?: string | null | undefined;
  /** Keeps it. The panel closes once the server has it. */
  onGive: (day: string) => Promise<unknown>;
}

/** Another day for something whose day has passed, given over the page. */
export function NewDay({ of, asks, about, likely = null, onGive }: NewDayProps) {
  const { layout } = useLook();
  const { day, hand, shut, today, visit } = useDayPage();
  const [on, setOn] = useState(likely);
  const { busy, error } = visit.of(of);
  const plan = day.plan.data?.calendar;
  return (
    <Panel
      open
      fills
      onClose={shut}
      title={asks}
      about={about}
      sub={
        <Words as="note" tone="mute" record="whole">
          {about}
        </Words>
      }
      foot={
        <>
          <Acts>
            <Go wide={layout === 'phone'} onPress={() => on && void onGive(on)} waiting={busy} notYet={on ? undefined : hand.newDay.first}>
              {on ? hand.setTo(on) : hand.newDay.choose}
            </Go>
          </Acts>
          {error ? <NotSaved error={error} /> : null}
        </>
      }
    >
      <DayRuler today={today} value={on} onChange={setOn} label={asks} last={lastDay(today)} calendar={plan ? calendarOf(plan.workingWeekdays, plan.holidays) : EVERY_DAY} notes={[]} />
    </Panel>
  );
}
