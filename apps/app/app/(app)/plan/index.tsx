import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { DRAFTS_PART } from '../../../src/registers/registerHref';
import { movedTo } from '../../../src/shell/moved';
import { SpaceHome } from '../../../src/spaces/SpaceHome';
import { useSession } from '../../../src/state/session';

/**
 * Plan's home. This address once opened the Project plan, and links to it carry a parameter, such as
 * the status strip's `/plan?filter=late`, so with any parameter it opens the Schedule with the same
 * parameters (docs/spaces-and-registers.md section 3.5). Its one parameter of its own is the part to
 * open it at: `focus=drafts-to-confirm`, from Today's "drafts to confirm" and the Deputy panel.
 */
export default function PlanHome() {
  const params = useLocalSearchParams();
  const { projectRole } = useSession();
  const own = Object.keys(params).length === 1 && params.focus === DRAFTS_PART;
  if (Object.keys(params).length > 0 && !own) return <Redirect href={movedTo('/plan', params, projectRole) as Href} />;
  return <SpaceHome space="plan" />;
}
