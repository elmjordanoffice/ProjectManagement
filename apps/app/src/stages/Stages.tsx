import { useSession } from '../state/session';
import { StagesView } from './StagesView';
import { StagesWaiting } from './StagesWaiting';
import { useStages } from './useStages';

/** Stages as it is opened. */
export default function Stages() {
  const { project } = useSession();
  const { seen, acts, failed, retry } = useStages();
  return seen ? <StagesView key={project?.id} seen={seen} acts={acts} /> : <StagesWaiting failed={failed} onRetry={retry} />;
}
