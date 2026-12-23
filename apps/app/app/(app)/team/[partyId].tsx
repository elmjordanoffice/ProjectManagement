import { Moved } from '../../../src/shell/Moved';

/** A party's old address, now under Plan → Team and roles. */
export default function OldParty() {
  return <Moved own={['partyId']} />;
}
