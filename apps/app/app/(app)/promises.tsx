import { useRouter } from 'expo-router';
import { useReadableContract } from '../../src/screens/hooks';
import { useTheme } from '../../src/theme/ThemeProvider';
import { EmptyState, PageHeader } from '../../src/ui';
import { HandshakeIcon } from '../../src/ui/icons';

/** Promises arrive with the approved plan (Phase 1b). Until then the screen explains what will be here. */
export default function Promises() {
  const t = useTheme();
  const router = useRouter();
  const contract = useReadableContract();
  return (
    <>
      <PageHeader title={t.m.promises.title} />
      <EmptyState
        icon={HandshakeIcon}
        title={t.m.promises.emptyTitle}
        body={t.m.promises.emptyBody}
        action={contract ? { label: t.m.promises.emptyAction, onPress: () => router.push(`/sources/${contract.id}`) } : undefined}
      />
    </>
  );
}
