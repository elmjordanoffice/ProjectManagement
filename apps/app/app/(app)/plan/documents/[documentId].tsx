import { useLocalSearchParams } from 'expo-router';
import { DocumentPage } from '../../../../src/contract/paper/DocumentPage';

/** A document of the project. `passage` and `quote` say which of its words the reader came for. */
export default function DocumentScreen() {
  const { documentId, passage, quote } = useLocalSearchParams<{ documentId: string; passage?: string; quote?: string }>();
  return <DocumentPage documentId={documentId} passage={passage} quote={quote} />;
}
