/**
 * A sent document's signed copy (docs/knowledge-and-archive.md section 6): the paper the other side
 * signed, kept beside the document's frozen copy, which it never changes. Whoever may read the copy
 * opens it; a manager attaches it from here while the project is not archived.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Text } from '../ui';
import { PaperclipIcon, SealCheckIcon } from '../ui/icons';
import { AddFileSheet } from './AddFileSheet';
import { useArchiveItems } from './data';

export function SignedCopy({ outgoingId, label, canAttach }: { outgoingId: string; label: string; canAttach: boolean }) {
  const t = useTheme();
  const router = useRouter();
  const { project } = useSession();
  const index = useArchiveItems();
  const [open, setOpen] = useState(false);
  const w = t.m.archive.signedCopy;
  const copy = index.data?.items.find((i) => i.type === 'file' && i.subKind === 'signed_copy' && i.linkedId === outgoingId);
  if (!index.data) return null;
  if (copy) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {w.attached}
        </Text>
        <Button label={w.open} icon={SealCheckIcon} size="small" onPress={() => router.push(`/plan/documents/${copy.id}`)} />
      </View>
    );
  }
  if (!canAttach || !index.data.manages || index.data.archived || !project) return null;
  return (
    <View style={{ flexDirection: 'row' }}>
      <Button label={w.action} icon={PaperclipIcon} onPress={() => setOpen(true)} />
      <AddFileSheet
        open={open}
        onClose={() => setOpen(false)}
        projectId={project.id}
        mode={{ kind: 'signed', of: { id: outgoingId, label } }}
        parties={index.data.parties}
        projectTags={[]}
        orgTags={[]}
      />
    </View>
  );
}
