import Schedule from '../../../app/app/(app)/plan/schedule';
import Today from '../../../app/app/(app)/today/index';
import plan from '../answers/schedule.json';
import today from '../answers/p1-today.json';
import { usePathname, walksTo } from '../router';
import { served, type Answers } from '../served';
import type { Stories } from '../story';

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

const stories: Stories = {
  crossing: served({ at: '/today', answers }, Both),
  tabs: served({ at: '/today', answers }, Anywhere),
};

export default stories;
