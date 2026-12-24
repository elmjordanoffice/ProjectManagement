import { AddFileSheet } from '../../../archive/AddFileSheet';
import { useArchiveItems } from '../../../archive/data';
import { Panel, useLook } from '../../../kit';
import { useSession } from '../../../state/session';
import { untilHere } from '../../../ui/untilHere';

/** The paper that the client signed, kept beside its change request. */
export function SignedPanel({ of, onClose }: { of: { id: string; label: string }; onClose: () => void }) {
  const { project } = useSession();
  const files = useArchiveItems();
  const { m } = useLook();
  if (!project) return null;
  if (!files.data)
    return (
      <Panel open onClose={onClose} title={m.archive.add.signedTitle}>
        {untilHere(files)}
      </Panel>
    );
  return <AddFileSheet open onClose={onClose} projectId={project.id} mode={{ kind: 'signed', of }} parties={files.data.parties} projectTags={[]} orgTags={[]} />;
}
