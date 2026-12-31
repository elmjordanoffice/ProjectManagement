import { useState } from 'react';
import type { PressableProps } from 'react-native';
import type { FocusMark } from './focusMark';

/**
 * Where a keyboard's ring stands. While Android is worked by a finger it puts focus on fields alone, so whatever else has it is worked
 * by keys. The system's own mark, a lighter square over the whole of the part, is off (`plugins/androidFocus.ts`).
 */
export function useFocusMark({ onFocus, onBlur }: Pick<PressableProps, 'onFocus' | 'onBlur'>): FocusMark {
  const [on, setOn] = useState(false);
  return {
    on,
    heard: {
      onFocus: (e) => {
        setOn(true);
        onFocus?.(e);
      },
      onBlur: (e) => {
        setOn(false);
        onBlur?.(e);
      },
    },
  };
}
