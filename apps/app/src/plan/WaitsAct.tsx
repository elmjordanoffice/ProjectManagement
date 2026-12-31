import { View } from 'react-native';
import { Act } from '../kit/parts';
import type { Waits } from './waits';

/** While no work leads to a milestone of the contract: the work that fits it put before it in one press; or, with none to offer, the way to choose it or to add the first. */
export function WaitsAct({ waits: { wait, way } }: { waits: Waits }) {
  const act = () => {
    if (wait)
      return (
        <Act small onPress={wait.onPress} waiting={wait.waiting}>
          {wait.words}
        </Act>
      );
    if (!way) return null;
    const { words, ...to } = way;
    return (
      <Act small {...to}>
        {words}
      </Act>
    );
  };
  // As wide as its line at most, so that a long name takes a second one.
  return <View style={{ alignItems: 'flex-start', maxWidth: '100%' }}>{act()}</View>;
}
