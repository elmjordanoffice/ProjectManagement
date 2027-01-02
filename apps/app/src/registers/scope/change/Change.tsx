import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { SaidOf, useSaidOf } from '../../../conversation/SaidOf';
import { SignedPanel } from '../../../documents/SignedPanel';
import { Heading, useLook } from '../../../kit';
import { errorCode } from '../../../lib/trpc';
import { useManagesProject } from '../../../money/data';
import { ManagersPage } from '../../../shell/NoPage';
import { useSession } from '../../../state/session';
import { ChangeView } from './ChangeView';
import { useChange } from './useChange';
import { Waiting } from './Waiting';

/** What the server says of a request that isn't there, or isn't this person's to read. */
const GONE = ['NOT_FOUND', 'notFound'];

/** What the conversation says of it. */
function Talk({ id }: { id: string }) {
  const said = useSaidOf({ type: 'change_request', id });
  return said ? (
    <View style={{ gap: 12 }}>
      <Heading size="name">{said.w.title}</Heading>
      <SaidOf of={said} />
    </View>
  ) : null;
}

/** One request for a change, as it is opened. It is the managers' alone. */
export default function Change() {
  const { m } = useLook();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { project } = useSession();
  const manages = useManagesProject();
  const { seen, acts, failed, retry } = useChange(id, manages);
  if (!manages) return <ManagersPage name={m.registerPages.pages.scope} back={{ words: m.nav.spaces.plan, href: '/plan' }} />;
  if (!seen || !acts) return <Waiting failed={failed} gone={GONE.includes(errorCode(failed) ?? '')} onRetry={retry} />;
  const { document, request } = seen.page;
  return (
    <ChangeView
      key={`${project?.id} ${id}`}
      seen={seen}
      acts={acts}
      talk={<Talk id={request.id} />}
      attach={(onClose) => (document ? <SignedPanel id={document.id} name={`CR-${request.number}`} onDone={onClose} onClose={onClose} /> : null)}
    />
  );
}
