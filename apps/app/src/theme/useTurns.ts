import { useEffect } from 'react';
import { pressed } from '../kit/pressed';
import { isWeb } from '../ui/web';
import { useTheme, type Theme } from './ThemeProvider';

let turns: typeof import('./turning').turns | null = null;

/** Where in the window the button is that was pressed, also where it was pressed with a key. */
function pressedAt(): { x: number; y: number } | null {
  const node = pressed.node();
  if (pressed.at() || !(node instanceof HTMLElement)) return pressed.at();
  const { x, y, width, height } = node.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
}

/**
 * The language and the appearance as a person changes them: in a browser the page is seen to turn from the one to the other
 * (`turning.ts`, which comes with the first thing that offers the choice). Until that is here, and in the apps, it changes at once.
 */
export function useTurns(): Pick<Theme, 'setLocale' | 'setAppearancePref'> {
  const { setLocale, setAppearancePref, prefs, layout } = useTheme();
  useEffect(() => {
    if (isWeb && !turns) void import('./turning').then((all) => (turns = all.turns), () => undefined);
  }, []);
  const seen =
    <Choice,>(change: (to: Choice) => void) =>
    (to: Choice) => {
      if (turns) turns(() => change(to), { still: prefs.reduceMotion, phone: layout === 'phone', from: pressedAt() });
      else change(to);
    };
  return { setLocale: seen(setLocale), setAppearancePref: seen(setAppearancePref) };
}
