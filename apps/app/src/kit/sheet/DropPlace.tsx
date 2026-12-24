import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Icon } from '../../ui/Icon';
import { CheckIcon, PlusIcon } from '../../ui/icons';
import { isWeb } from '../../ui/web';
import { edge } from '../edge';
import { useLook } from '../look';
import { Act } from '../parts';
import { usePlace } from '../parts/landing';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';

export interface DropPlaceProps {
  /** "Choose the file, or drop it here". */
  words: string;
  /** While a file is held over it. */
  let: string;
  /** What it takes. */
  kinds: string;
  onPress: () => void;
  /** A file was let go on it. Only a browser has this. */
  onDrop: (file: File) => void;
  /** What stands in it in place of its words: a page the size of a file. */
  children?: (over: boolean) => ReactNode;
  high?: number;
  width?: number;
  landing?: string;
}

/** The place a file is added: it is pressed to choose one, and where there is a pointer a file can be let go on it. */
export function DropPlace({ words, let: over, kinds, onPress, onDrop, children, high = 148, width, landing }: DropPlaceProps) {
  const { c } = useLook();
  const [held, setHeld] = useState(false);
  const place = usePlace<TargetNode>(landing);
  const dropped = useRef(onDrop);
  dropped.current = onDrop;
  useEffect(() => {
    const at = isWeb ? (place.current as unknown as HTMLElement | null) : null;
    if (!at) return;
    const on = (e: DragEvent) => {
      e.preventDefault();
      setHeld(true);
    };
    const off = (e: DragEvent) => {
      if (!at.contains(e.relatedTarget as Node | null)) setHeld(false);
    };
    const drop = (e: DragEvent) => {
      e.preventDefault();
      setHeld(false);
      const file = e.dataTransfer?.files[0];
      if (file) dropped.current(file);
    };
    at.addEventListener('dragover', on);
    at.addEventListener('dragleave', off);
    at.addEventListener('drop', drop);
    return () => {
      at.removeEventListener('dragover', on);
      at.removeEventListener('dragleave', off);
      at.removeEventListener('drop', drop);
    };
  }, [place]);
  return (
    <Target
      ref={place}
      to={{ onPress }}
      style={({ hovered }) => ({
        minHeight: high,
        width,
        alignSelf: width ? 'flex-start' : 'stretch',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 16,
        borderRadius: children ? 4 : corners.choice,
        borderWidth: 1.5,
        borderStyle: held ? 'solid' : 'dashed',
        borderColor: held || hovered ? c.ink : c.control,
        backgroundColor: held ? c.hover : undefined,
      })}
    >
      {({ hovered }) =>
        children ? (
          children(held || hovered)
        ) : (
          <>
            <Icon icon={PlusIcon} weight="bold" size={20} color={c.ink} />
            <Words weight="600" align="center" balance>
              {held ? over : words}
            </Words>
            <Words as="note" tone="mute" align="center" balance>
              {kinds}
            </Words>
          </>
        )
      }
    </Target>
  );
}

/** The file that was chosen, with the way to choose another. */
export function Chosen({ name, note, change, landing, onChange }: { name: string; note?: string | null; change: string; landing?: string; onChange: () => void }) {
  const { c } = useLook();
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8, paddingHorizontal: 16, borderRadius: corners.choice }, edge(c.hair, 1)]}>
      <Icon icon={CheckIcon} weight="bold" size={16} color={c.ink} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words weight="600" tight record>
          {name}
        </Words>
        {note ? (
          <Words as="note" tone="mute">
            {note}
          </Words>
        ) : null}
      </View>
      <Act small landing={landing} onPress={onChange}>
        {change}
      </Act>
    </View>
  );
}
