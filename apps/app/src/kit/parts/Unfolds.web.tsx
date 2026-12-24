import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { View } from 'react-native';
import { useLook } from '../look';
import { pressed } from '../pressed';
import type { TargetNode } from '../Target';
import type { UnfoldsProps } from './contract';
import { Unfolding } from './unfolding';

const element = (node: unknown) => node as HTMLElement | null;

export function Unfolds({ open, ...rest }: UnfoldsProps) {
  const [folding] = useState(() => new Unfolding());
  // What stood open as its page was drawn has nowhere to come from.
  const drawn = useRef(false);
  useEffect(() => {
    drawn.current = true;
    return () => folding.clear();
  }, [folding]);
  return open ? <Held {...rest} folding={folding} moves={() => drawn.current} /> : null;
}

function Held({ folding, moves, bring = false, shutsAtOnce = false, children, ...view }: Omit<UnfoldsProps, 'open'> & { folding: Unfolding; moves: () => boolean }) {
  const { still } = useLook();
  const box = useRef<TargetNode>(null);
  const now = useRef({ still, moves, bring, shutsAtOnce });
  useLayoutEffect(() => {
    now.current = { still, moves, bring, shutsAtOnce };
  });
  useLayoutEffect(() => {
    const node = element(box.current);
    if (!node) return;
    if (now.current.moves()) folding.opens(node, now.current.still, now.current.bring);
    return () => (now.current.shutsAtOnce ? folding.clear() : folding.shuts(node, now.current.still));
  }, [folding]);
  return (
    <View ref={box} {...view}>
      {children}
    </View>
  );
}

/** Puts more into the list whose button was pressed, and what stands under it moves out of the way. */
export function useGrows(): (change: () => void) => void {
  const { still } = useLook();
  const [folding] = useState(() => new Unfolding());
  useEffect(() => () => folding.clear(), [folding]);
  return useCallback(
    (change) => {
      const from = element(pressed.node());
      if (from?.isConnected) folding.grows(from, change, still);
      else change();
    },
    [folding, still],
  );
}

/** The press that shows all of a part that is cut, `box`, and puts it back: what is under it moves, and nothing jumps. */
export function useTurns(box: RefObject<TargetNode | null>, open: boolean, setOpen: (open: boolean) => void): () => void {
  const { still } = useLook();
  const [folding] = useState(() => new Unfolding());
  const was = useRef(open);
  useLayoutEffect(() => {
    if (was.current === open) return;
    was.current = open;
    const node = element(box.current);
    if (open) folding.wide();
    else if (node) folding.narrow(node);
  }, [box, folding, open]);
  useEffect(() => () => folding.clear(), [folding]);
  return useCallback(() => {
    const node = element(box.current);
    if (still || !node) return setOpen(!open);
    if (open) return folding.narrows(() => setOpen(false));
    folding.widens(node);
    setOpen(true);
  }, [box, folding, open, setOpen, still]);
}
