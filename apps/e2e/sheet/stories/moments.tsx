import Schedule from '../../../app/app/(app)/plan/schedule';
import Today from '../../../app/app/(app)/today/index';
import plan from '../answers/schedule.json';
import today from '../answers/p1-today.json';
import { usePathname, walksTo } from '../router';
import { served, type Answers } from '../served';
import type { Stories } from '../story';

/** Both pages of the demo project on 10 March 2027. The sidebar leads from one to the other: Plan was left on the Schedule. */
function Both() {
  walksTo({ '/today': '/today', '/today/all': '/today', '/plan': '/plan/schedule' });
  return usePathname() === '/today' ? <Today /> : <Schedule />;
}
const answers = { ...(plan as Answers), ...(today as Answers), 'ask.offered': { offered: true } };

const stories: Stories = {
  crossing: served({ at: '/today', answers }, Both),
};

export default stories;
