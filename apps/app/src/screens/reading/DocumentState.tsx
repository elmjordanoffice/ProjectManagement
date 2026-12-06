import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { pluralise } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTheme } from '../../theme/ThemeProvider';
import { Spinner, Status, Text } from '../../ui';

type DocumentRow = AppRouterOutputs['projects']['documents'][number];

/** A document that isn't readable yet: being processed, refused with the reason, or failed. */
export function DocumentState({ doc }: { doc: Pick<DocumentRow, 'status' | 'refusalReason' | 'refusalPages'> }) {
  const t = useTheme();
  if (doc.status === 'uploaded' || doc.status === 'parsing') {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }} role="status">
        <Spinner />
        <Text variant="footnote" tone="muted">
          {t.m.documents.processing}
        </Text>
      </View>
    );
  }
  if (doc.status === 'refused' || doc.status === 'failed') {
    const reason = doc.status === 'refused' && doc.refusalReason ? t.m.documents.refusals[doc.refusalReason] : t.m.documents.failedBody;
    const pages =
      doc.refusalReason === 'scanned' && doc.refusalPages.length > 0
        ? pluralise(t.locale, t.m.documents.scannedPages, doc.refusalPages.length, { pages: doc.refusalPages.slice(0, 8).join(', ') })
        : null;
    return (
      <View style={{ gap: space[1] }}>
        <Status tone="red" label={doc.status === 'refused' ? t.m.documents.refused : t.m.documents.failed} />
        <Text variant="footnote" tone="muted">
          {pages ? `${reason} ${pages}` : reason}
        </Text>
      </View>
    );
  }
  return null;
}
