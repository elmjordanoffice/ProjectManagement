import { useLook } from '../kit';
import { managesRegisters } from '../registers/views';
import { ManagersPage } from '../shell/NoPage';
import { useSession } from '../state/session';
import { ImportView, ImportWaiting } from './ImportView';
import { useImportActs, useImportSeen } from './usePages';

/** Importing values, as it is opened. It is the managers' alone. */
export default function Import() {
  const { m } = useLook();
  const { project, projectRole } = useSession();
  const manages = managesRegisters(projectRole);
  const { seen, failed, retry } = useImportSeen(manages);
  const acts = useImportActs();
  if (!manages) return <ManagersPage name={m.registerPages.pages.scope} back={{ words: m.nav.spaces.plan, href: '/plan' }} />;
  if (!seen) return <ImportWaiting failed={failed} onRetry={retry} />;
  return <ImportView key={project?.id} seen={seen} acts={acts} />;
}
