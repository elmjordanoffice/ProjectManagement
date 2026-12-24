import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { useArchiveItems } from '../../../archive/data';
import { SignedPanel } from '../../../documents/SignedPanel';
import { errorCode } from '../../../lib/trpc';
import { useManagesProject } from '../../../money/data';
import { useSession } from '../../../state/session';
import { ChangeView } from './ChangeView';
import { useChange } from './useChange';
import { Waiting } from './Waiting';

/** What the server says of a request that isn't there, or isn't this person's to read. */
const GONE = ['NOT_FOUND', 'notFound'];

/** One request for a change, as it is opened. It is the managers' alone. */
export default function Change() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { project } = useSession();
  const manages = useManagesProject();
  const { seen, acts, failed, retry } = useChange(id, manages);
  const files = useArchiveItems();
  if (!manages) return <Redirect href={'/plan' as Href} />;
  if (!seen || !acts) return <Waiting failed={failed} gone={GONE.includes(errorCode(failed) ?? '')} onRetry={retry} />;
  const { document, request } = seen.page;
  return (
    <ChangeView
      key={`${project?.id} ${id}`}
      seen={seen}
      acts={acts}
      attach={(onClose) => (document ? <SignedPanel id={document.id} name={`CR-${request.number}`} parties={files.data?.parties ?? []} onDone={onClose} onClose={onClose} /> : null)}
    />
  );
}
