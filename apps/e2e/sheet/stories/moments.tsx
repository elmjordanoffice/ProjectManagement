import { useState } from 'react';
import { View } from 'react-native';
import { GoLiveLine } from '@/drawings/slip/GoLive';
import { Target } from '@/kit/Target';
import { Words } from '@/kit/Words';
import Schedule from '../../../app/app/(app)/plan/schedule';
import Today from '../../../app/app/(app)/today/index';
import type { AppRouterInputs, AppRouterOutputs } from '@almodeer/server/router';
import { withDates } from '@/lib/instant/kinds/taskDates';
import plan from '../answers/schedule.json';
import today from '../answers/p1-today.json';
import { usePathname, walksTo } from '../router';
import { served, type Answers } from '../served';
import { useSay, type Stories } from '../story';

/** Both pages of the demo project on 10 March 2027. Here the sidebar's Plan stands for every way from the one to the other. */
function Both() {
  walksTo({ '/today': '/today', '/today/all': '/today', '/plan': '/plan/schedule' });
  return usePathname() === '/today' ? <Today /> : <Schedule />;
}
/** Today, whichever of the four spaces the person says they are in: it is the bar under it that is looked at. */
function Anywhere() {
  walksTo({ '/today': '/today', '/plan': '/plan', '/run': '/run', '/report': '/report' });
  return <Today />;
}
const answers = { ...(plan as Answers), ...(today as Answers), 'ask.offered': { offered: true } };

/** The Schedule with a server that keeps the days it is sent, and counts what took other days with them. */
function kept(): Answers {
  const said = plan as unknown as { 'plan.get': AppRouterOutputs['plan']['get'] } & Answers;
  let now = said['plan.get'];
  return {
    ...said,
    'plan.get': () => now,
    'plan.updateTask': ({ version, ...change }: AppRouterInputs['plan']['updateTask']) => {
      const next = withDates(now, change);
      const other = next.tasks.filter((task, i) => task.id !== change.taskId && !task.summary && (task.start !== now.tasks[i]!.start || task.finish !== now.tasks[i]!.finish));
      now = { ...next, tasks: next.tasks.map(({ proposed: _, ...task }) => (task.id === change.taskId ? { ...task, version: version + 1 } : task)) };
      return { version: version + 1, moved: other.length };
    },
  };
}

/** Go-live's line, which is told another pace with each press, as the server works it out again. */
function Pace() {
  const say = useSay();
  const [late, setLate] = useState(false);
  return (
    <View style={{ width: 196 }}>
      <GoLiveLine start="2027-01-10" today="2027-03-10" due={{ on: '2027-08-31', or: null }} lands={{ plan: null, pace: late ? '2028-02-20' : '2027-12-08' }} metOn={null} untold={false} />
      <Target to={{ onPress: () => setLate(!late) }}>
        <Words>{say('Work it out again', 'حساب الموعد من جديد')}</Words>
      </Target>
    </View>
  );
}

const stories: Stories = {
  crossing: served({ at: '/today', answers }, Both),
  pace: () => <Pace />,
  moving: served({ at: '/plan/schedule', answers: kept() }, Schedule),
  tabs: served({ at: '/today', answers }, Anywhere),
};

export default stories;
