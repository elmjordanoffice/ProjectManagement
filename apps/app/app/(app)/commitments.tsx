import { useRouter } from 'expo-router';
import { useReadableContract } from '../../src/screens/hooks';
import { useTheme } from '../../src/theme/ThemeProvider';
import { EmptyState, PageHeader } from '../../src/ui';
import { HandshakeIcon } from '../../src/ui/icons';

/** Commitments are tracked from Phase 2 (docs/prd.md). Until then the page says what a commitment is and where to find them: the contract. */
export default function Promises() {
  const t = useTheme();
  const router = useRouter();
  const contract = useReadableContract();
  return (
    <>
      <PageHeader title={t.m.commitments.title} />
      <EmptyState
        icon={HandshakeIcon}
        title={t.m.commitments.emptyTitle}
        body={t.m.commitments.emptyBody}
        action={contract ? { label: t.m.commitments.emptyAction, onPress: () => router.push(`/documents/${contract.id}`) } : undefined}
      />
    </>
  );
}
