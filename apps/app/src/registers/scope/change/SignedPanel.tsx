import { AddFileSheet } from '../../../archive/AddFileSheet';
import { useArchiveItems } from '../../../archive/data';
import { useSession } from '../../../state/session';

/** The paper that the client signed, kept beside its change request. */
export function SignedPanel({ of, onClose }: { of: { id: string; label: string }; onClose: () => void }) {
  const { project } = useSession();
  const files = useArchiveItems();
  if (!project || !files.data) return null;
  return <AddFileSheet open onClose={onClose} projectId={project.id} mode={{ kind: 'signed', of }} parties={files.data.parties} projectTags={[]} orgTags={[]} />;
}
