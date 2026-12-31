import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { PlanHome } from '../../../src/planHome/PlanHome';
import { DRAFTS_PART } from '../../../src/registers/registerHref';
import { movedTo, queryString } from '../../../src/shell/moved';
import { useSession } from '../../../src/state/session';

/**
 * Plan's own page. This address once opened the Project plan, and links to it carry a parameter, such as the status strip's
 * `/plan?filter=late`, so with any parameter it opens the Schedule with the same parameters (docs/spaces-and-registers.md
 * section 3.5). Its one parameter of its own opens the drafts that wait over it: `focus=drafts-to-confirm`, from Today's
 * "drafts to confirm" and Deputy's panel.
 */
export default function Plan() {
  const params = useLocalSearchParams();
  const { projectRole } = useSession();
  const own = params.focus === DRAFTS_PART && !queryString(params, ['focus', 'in']);
  const to = movedTo('/plan', params, projectRole);
  if (to !== '/plan' && !own) return <Redirect href={to as Href} />;
  return <PlanHome />;
}
