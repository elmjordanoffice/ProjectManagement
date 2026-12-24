import { useLook } from '../kit';
import { Icon } from '../ui/Icon';
import { LockSimpleIcon } from '../ui/icons';

/** What stands at the end of a thing that can't be changed here. The words beside it say why. */
export function Lock() {
  const { c } = useLook();
  return <Icon icon={LockSimpleIcon} size={18} color={c.mute} />;
}
