import { useLocalSearchParams } from 'expo-router';
import { STAGES } from '@almodeer/domain';
import { useSession } from '../state/session';
import type { Shown } from './contract';
import { StagesView } from './StagesView';
import { StagesWaiting } from './StagesWaiting';
import { useStages } from './useStages';

const SHOWN: readonly Shown[] = [...STAGES, 'monitoring'];

/** Stages as it is opened, or the checks of the stage its link names. */
export default function Stages() {
  const { project } = useSession();
  const { stage } = useLocalSearchParams<{ stage?: string }>();
  const { seen, acts, failed, retry } = useStages();
  return seen ? <StagesView key={project?.id} seen={seen} acts={acts} shows={SHOWN.find((one) => one === stage)} /> : <StagesWaiting failed={failed} onRetry={retry} />;
}
