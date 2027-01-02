import { useRef, type ComponentRef } from 'react';
import type { View } from 'react-native';
import { glide, scrollerOf } from '../kit/parts/bringUp';
import { useLook } from '../kit';
import { isWeb } from '../ui/web';
import { upTo } from './upTo';

/** A change that is chosen bends the line over it. Where that stands above the window, the page brings it back. */
export function useLineInSight(choose: (id: string | null) => void) {
  const { still } = useLook();
  const line = useRef<ComponentRef<typeof View>>(null);
  const changes = useRef<ComponentRef<typeof View>>(null);
  const onChoose = (id: string | null) => {
    choose(id);
    const [bent, pressed] = [line.current, changes.current] as unknown as (HTMLElement | null)[];
    const scroller = isWeb && id !== null && bent ? scrollerOf(bent) : null;
    if (!scroller || !bent || !pressed) return;
    const by = upTo(bent.getBoundingClientRect(), pressed.getBoundingClientRect(), scroller.getBoundingClientRect());
    if (by) glide(scroller, by, still);
  };
  return { line, changes, onChoose };
}
