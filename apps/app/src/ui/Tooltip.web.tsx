/**
 * The label of an icon-only button, with its shortcut, shown on hover and on keyboard focus (UX-34):
 * "Indent · Alt+Shift+→". It is drawn on the page itself, above every panel, so a toolbar's
 * rounded glass or a scrolling list never clips it. The button's own name and aria-keyshortcuts
 * already tell a screen reader the same, so nothing here is announced.
 */
import { useEffect, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { onItsWay } from '../kit/frame/useAside';
import { useLook } from '../kit/look';
import { useTheme } from '../theme/ThemeProvider';
import { shortcutText } from './keys';
import type { TooltipProps } from './Tooltip';

export type { TooltipProps } from './Tooltip';

/** A pointer resting on a button for this long shows its label; keyboard focus shows it at once. */
const HOVER_DELAY_MS = 350;
const GAP = 6;
const EDGE = 8;

export function Tooltip({ label, shortcut, show }: TooltipProps) {
  const t = useTheme();
  const marker = useRef<ComponentRef<typeof View>>(null);
  const keys = shortcut ? shortcutText(shortcut) : null;
  const look = useLook().letters('small', { weight: '600' });
  const colours = { fill: t.c.button, ink: t.c.onButton };

  useEffect(() => {
    if (!show) return;
    const host = (marker.current as unknown as HTMLElement | null)?.parentElement;
    if (!host) return;
    let bubble: HTMLDivElement | null = null;
    const draw = () => {
      bubble = document.createElement('div');
      bubble.setAttribute('role', 'tooltip');
      bubble.dir = t.isRTL ? 'rtl' : 'ltr';
      bubble.lang = t.locale;
      Object.assign(bubble.style, {
        position: 'fixed',
        zIndex: '10000',
        pointerEvents: 'none',
        width: 'max-content',
        maxWidth: `calc(100vw - ${2 * EDGE}px)`,
        padding: '5px 10px',
        borderRadius: '8px',
        background: colours.fill,
        color: colours.ink,
        boxShadow: '0 6px 18px rgba(0,0,0,0.25)',
        // Seen only where the system sets its own colours and leaves no shadow.
        outline: '1px solid transparent',
        fontFamily: look.fontFamily,
        fontWeight: '600',
        fontSize: `${look.fontSize}px`,
        lineHeight: `${look.lineHeight}px`,
      } satisfies Partial<CSSStyleDeclaration>);
      bubble.append(label);
      if (keys) {
        const shortcutPart = document.createElement('span');
        // Keys read left to right in Arabic too; the arrows themselves are already mirrored by the control.
        shortcutPart.dir = 'ltr';
        shortcutPart.style.fontWeight = '500';
        shortcutPart.style.opacity = '0.85';
        shortcutPart.style.whiteSpace = 'nowrap';
        shortcutPart.textContent = keys;
        bubble.append(' · ', shortcutPart);
      }
      document.body.append(bubble);
      const anchor = host.getBoundingClientRect();
      const size = bubble.getBoundingClientRect();
      const left = Math.max(EDGE, Math.min(anchor.left + onItsWay(host) + anchor.width / 2 - size.width / 2, window.innerWidth - size.width - EDGE));
      const below = anchor.bottom + GAP + size.height <= window.innerHeight - EDGE;
      bubble.style.left = `${left}px`;
      bubble.style.top = `${below ? anchor.bottom + GAP : anchor.top - GAP - size.height}px`;
    };
    // Drawn or still on its way: a button that is pressed at once must not say its name over what it opened.
    const hide = () => {
      clearTimeout(timer);
      bubble?.remove();
      bubble = null;
    };
    // Pressing the button, a key that acts on it, or scrolling puts the label away until the next hover or focus.
    const onKey = (e: KeyboardEvent) => {
      if (!['Shift', 'Alt', 'Control', 'Meta', 'Tab'].includes(e.key)) hide();
    };
    const timer = setTimeout(draw, host.matches(':focus-visible') ? 0 : HOVER_DELAY_MS);
    window.addEventListener('pointerdown', hide, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', hide, true);
    return () => {
      hide();
      window.removeEventListener('pointerdown', hide, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', hide, true);
    };
  }, [show, label, keys, t.isRTL, t.locale, look.fontFamily, look.fontSize, look.lineHeight, colours.fill, colours.ink]);

  return <View ref={marker} aria-hidden pointerEvents="none" style={{ position: 'absolute', width: 0, height: 0 }} />;
}
