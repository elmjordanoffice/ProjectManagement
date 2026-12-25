import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { Stone, type StonesProps } from '../drawings/marks';
import { useLook } from '../kit/look';
import { isWeb } from '../ui/web';
import { reaches } from './reached';
import { useTaskPage } from './useTask';

/** What a part of the panel is to a milestone being met, written on its element (`reached.ts`): the line that runs, the stone it runs to, or a mark that is ink because of it. */
export const reach = (what: 'line' | 'stone' | 'mark'): object => (isWeb ? { dataSet: { reach: what } } : {});

const OVER = { position: 'absolute', inset: 0 } as const;

/** The stone of a milestone that was met just now. What it was stands under it until it is full. */
export function Fills({ size }: Pick<StonesProps, 'size'>) {
  const { c, still } = useLook();
  const { reached } = useTaskPage();
  const over = useRef(reached);
  const node = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    over.current = reached;
  });
  useLayoutEffect(() => {
    if (!isWeb) return over.current();
    return reaches(node.current as unknown as HTMLElement, { still, colour: c.ink }, () => over.current());
  }, [still, c.ink]);
  return (
    <View>
      <Stone state="open" size={size} />
      <View ref={node} {...reach('stone')} style={OVER}>
        <Stone state="done" size={size} />
      </View>
    </View>
  );
}

/** The same stone once more, at the head of the panel: full when the line that goes out has come by. */
export const Follows = ({ size }: Pick<StonesProps, 'size'>) => (
  <View>
    <Stone state="open" size={size} />
    <View {...reach('mark')} style={OVER}>
      <Stone state="done" size={size} />
    </View>
  </View>
);
