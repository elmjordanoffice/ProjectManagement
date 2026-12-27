import { useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLook } from '../look';
import { pressed } from '../pressed';
import type { TargetNode } from '../Target';
import type { GrownProps } from './Grown';
import { LayersContext } from './growth';
import { Moving } from './moving';
import { towards } from './smooth';

const NOWHERE = { x: 0, y: 0 };
const element = (node: unknown) => node as HTMLElement | null;

/** What opens and goes, in a browser: `moving.ts` says how. What was pressed stays lit while it is open. */
export function Grown({ how, place, corner, middle, dims, ready = true, tall = 0, solid = false, thrown, style, children, ref, ...rest }: GrownProps) {
  const { still, rtl } = useLook();
  const box = useRef<TargetNode>(null);
  const dim = useRef<HTMLDivElement>(null);
  const [moving] = useState(() => new Moving());
  useImperativeHandle(ref, () => box.current as TargetNode);
  const now = useRef({ how, place, middle, tall, solid, still, rtl });
  useLayoutEffect(() => {
    now.current = { how, place, middle, tall, solid, still, rtl };
  });
  useLayoutEffect(() => {
    const node = element(box.current);
    if (!ready || !node) return;
    const { middle: at, rtl: turned, solid: one, ...as } = now.current;
    if (one) moving.holds(as.how === 'message' ? [node] : [...node.children]);
    moving.enter({ ...as, box: node, dims: dim.current, asked: pressed.asked(), from: towards(as.how, at ? pressed.at() : null, at ?? NOWHERE, turned) });
    // Nothing was pressed for a message.
    const release = as.how === 'message' ? null : pressed.hold(moving.wasDrawn);
    return () => {
      release?.();
      moving.leave(thrown?.() ?? null);
    };
  }, [moving, ready, thrown]);
  return (
    <LayersContext.Provider value={moving.holds}>
      {/* It closes on a whole press and is no control, so nothing puts the keyboard on it. */}
      {dims ? <div ref={dim} aria-hidden onClick={dims.onPress} style={{ position: 'absolute', inset: 0, background: dims.colour }} /> : null}
      <View {...rest} {...({ dataSet: solid ? { solid: '' } : undefined } as object)} ref={box} style={[style, corner ? { transformOrigin: corner } : null]}>
        {children}
      </View>
    </LayersContext.Provider>
  );
}
