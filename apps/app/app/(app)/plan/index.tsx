import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { movedTo } from '../../../src/shell/moved';
import { SpaceHome } from '../../../src/spaces/SpaceHome';
import { useSession } from '../../../src/state/session';

/**
 * Plan's home. This address once opened the Project plan, and links to it carry a parameter, such as
 * the status strip's `/plan?filter=late`, so with any parameter it opens the Schedule with the same
 * parameters (docs/spaces-and-registers.md section 3.5).
 */
export default function PlanHome() {
  const params = useLocalSearchParams();
  const { projectRole } = useSession();
  if (Object.keys(params).length > 0) return <Redirect href={movedTo('/plan', params, projectRole) as Href} />;
  return <SpaceHome space="plan" />;
}
