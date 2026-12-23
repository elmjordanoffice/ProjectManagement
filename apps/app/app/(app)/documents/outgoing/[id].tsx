import { Moved } from '../../../../src/shell/Moved';

/** An outgoing document's old address, now under Plan → Documents. */
export default function OldOutgoing() {
  return <Moved own={['id']} />;
}
