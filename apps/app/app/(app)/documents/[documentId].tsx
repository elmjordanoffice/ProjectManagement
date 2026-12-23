import { Moved } from '../../../src/shell/Moved';

/** A document's old address, now under Plan → Documents. */
export default function OldDocument() {
  return <Moved own={['documentId']} />;
}
