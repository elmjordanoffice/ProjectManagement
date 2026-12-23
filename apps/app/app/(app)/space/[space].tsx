import { Moved } from '../../../src/shell/Moved';

/** The redesign's phone homes, /space/plan and the like, now each space's own address. */
export default function OldSpaceHome() {
  return <Moved own={['space']} />;
}
