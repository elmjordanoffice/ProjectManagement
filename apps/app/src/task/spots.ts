import { useMemo, useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { putOn } from '../kit/parts/landing';
import { isWeb } from '../ui/web';

type Spot = ComponentRef<typeof View>;

const FILLED_IN = 'input, textarea, [role="slider"], [aria-pressed], [role="radio"]';

export interface Spots {
  /** Makes a part of a form one that can be gone to by its name. */
  spot: (name: string) => (node: Spot | null) => void;
  /** Puts the keyboard on the first thing to fill in there, and brings it into sight. */
  goTo: (name: string) => void;
}

/** The parts of a form, for a press that can't be done yet to go to the one that is missing. */
export function useSpots(): Spots {
  const at = useRef(new Map<string, Spot>());
  return useMemo(() => {
    const set = new Map<string, (node: Spot | null) => void>();
    return {
      spot: (name) => {
        const known = set.get(name) ?? ((node) => void (node ? at.current.set(name, node) : at.current.delete(name)));
        set.set(name, known);
        return known;
      },
      goTo: (name) => {
        const part = at.current.get(name);
        if (!part) return;
        if (!isWeb) return putOn(part);
        const whole = part as unknown as HTMLElement;
        const field = whole.querySelector<HTMLElement>(FILLED_IN);
        if (field) putOn(field);
        whole.scrollIntoView({ block: 'nearest' });
      },
    };
  }, []);
}
