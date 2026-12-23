import { Redirect, type Href } from 'expo-router';
import { managesRegisters } from '../registers/views';
import { useSession } from '../state/session';
import { ImportView, ImportWaiting } from './ImportView';
import { BENEFITS_HREF } from './say';
import { useImportActs, useImportSeen } from './usePages';

/** Importing values, as it is opened. It is the managers' alone. */
export default function Import() {
  const { project, projectRole } = useSession();
  const manages = managesRegisters(projectRole);
  const { seen, failed, retry } = useImportSeen(manages);
  const acts = useImportActs();
  if (!manages) return <Redirect href={BENEFITS_HREF as Href} />;
  if (!seen) return <ImportWaiting failed={failed} onRetry={retry} />;
  return <ImportView key={project?.id} seen={seen} acts={acts} />;
}
