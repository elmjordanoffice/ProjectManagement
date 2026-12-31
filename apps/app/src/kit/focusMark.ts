import type { PressableProps } from 'react-native';

export interface FocusMark {
  on: boolean;
  /** What the part has to hear for it, together with what it was given itself. */
  heard: Pick<PressableProps, 'onFocus' | 'onBlur'> | null;
}

const NONE: FocusMark = { on: false, heard: null };

/** Where a keyboard's ring stands in the Android app. A browser tells a Pressable itself, and an iPhone draws a mark of its own for whoever works it by keyboard. */
export const useFocusMark = (_own: Pick<PressableProps, 'onFocus' | 'onBlur'>): FocusMark => NONE;
