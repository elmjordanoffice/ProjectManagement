import { useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Animated, Easing, PanResponder, type GestureResponderHandlers, type ScrollView } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { movement } from '@almodeer/tokens';
import { useLook } from '../look';
import { isWeb } from '../../ui/web';
import type { Thrown } from '../frame/moving';
import { letGo, pulls, takes, type Rest } from './pull';

/** What an app leaves free between a sheet at its tallest and the phone's clock, so that the page is still seen behind it. A browser's window ends under the clock. */
const UNDER_CLOCK = isWeb ? 0 : 8;
/** A finger that stood still this long before it let go threw nothing. */
const STOOD = 80;
/** A browser sends a click after a pull that ends on the handle. Within this long of letting go, it isn't a press. */
const CLICK = 300;
const curve = Easing.bezier(...movement.curve);

/** A finger here chooses words, or moves the cursor. */
const writes = (at: EventTarget | null) => at instanceof Element && at === document.activeElement && at.matches('input, textarea');

/** Neither the body nor anything in it between the two has been scrolled down. */
function atTop(at: EventTarget | null, body: HTMLElement): boolean {
  for (let node = at instanceof Element ? at : null; node; node = node.parentElement) {
    if (node.scrollTop > 0) return false;
    if (node === body) return true;
  }
  return false;
}

type By = Animated.AnimatedInterpolation<number>;
type Moved = { transform: { translateY: By }[] };

export interface Pull {
  /** The sheet's height, and how far down it stands. */
  style: Moved & { height: number | By };
  /** On its way to the whole screen: what it holds is seen as far as its foot, and that stays at the window's own. */
  body: { clipPath: Animated.AnimatedInterpolation<string> } | null;
  foot: Moved | null;
  /** For the part of it a finger pulls. */
  handlers: GestureResponderHandlers;
  whole: boolean;
  /** How much of the window it opens on. */
  part: number;
  /** What it leaves free over it at its tallest, whatever takes the room under it. */
  free: number;
  /** How a finger left it, for what takes it out of the window. */
  thrown: () => Thrown | null;
  /** To the whole screen and back, without a pull. */
  turn: () => void;
}

/**
 * A phone's sheet under a finger: down closes it, up takes it to the whole screen. `share` is how much of the screen it opens
 * on. What it holds, in `body`, pulls it down too, from its own top. A finger catches it wherever it is on its way.
 */
export function usePull(share: number, onClose: () => void, body: RefObject<ComponentRef<typeof ScrollView> | null>): Pull {
  const { window, still, layout } = useLook();
  const on = layout === 'phone';
  const top = (useContext(SafeAreaInsetsContext)?.top ?? 0) + UNDER_CLOCK;
  const whole = window.height - top;
  const part = Math.min(window.height * share, whole);
  const [rest, setRest] = useState<Exclude<Rest, 'closed'>>('part');
  // How much of it stands on the screen. Under `part` it slides down as it is; over it, it is as tall as the screen at once and
  // slides up, so that nothing in it is laid out again on the way.
  const [at] = useState(() => new Animated.Value(part));
  const [over, setOver] = useState(false);
  const tall = isWeb && over;

  /** How a finger let go of it, and when. */
  const threw = useRef({ speed: 0, time: -CLICK });
  const stood = useRef(part);
  useEffect(() => {
    const ear = at.addListener(({ value }) => (stood.current = value));
    return () => {
      at.stopAnimation();
      at.removeListener(ear);
    };
  }, [at]);
  const thrown = useCallback(() => ({ y: part - stood.current, speed: performance.now() - threw.current.time < CLICK ? Math.max(0, threw.current.speed) : 0 }), [part]);

  const goTo = useEffectEvent((next: Rest, speed = 0, from = 0) => {
    if (next !== 'closed') setRest(next);
    const to = { part, whole, closed: 0 }[next];
    const move = (where: number, duration: number) => Animated.timing(at, { toValue: where, duration: still ? 0 : duration, easing: curve, useNativeDriver: false });
    if (next === 'whole') setOver(true);
    move(to, takes(from - to, speed, movement.standard)).start(({ finished }) => {
      if (!finished) return;
      if (next === 'part') setOver(false);
      if (next !== 'closed') return;
      if (!isWeb) return onClose();
      // Whoever holds it kept it open.
      setRest('part');
      move(part, movement.standard).start();
    });
    // In a browser it is let go of at once, and goes on from here with the finger's own speed.
    if (isWeb && next === 'closed') onClose();
  });
  const stands = rest === 'whole' ? whole : part;
  const movedAt = useRef(0);
  /** How much of it stood there as the finger took it. */
  const held = useRef(part);
  const taken = useEffectEvent(() => at.stopAnimation((now) => (held.current = now)));
  const moved = useEffectEvent((dy: number) => {
    movedAt.current = performance.now();
    const now = Math.min(held.current - dy, whole);
    if (now > part) setOver(true);
    at.setValue(now);
  });
  const leftAt = useRef(-CLICK);
  const left = useEffectEvent((dy: number, speed: number) => {
    leftAt.current = performance.now();
    const [now, fast] = [Math.min(held.current - dy, whole), leftAt.current - movedAt.current > STOOD ? 0 : speed];
    threw.current = { speed: fast, time: leftAt.current };
    goTo(letGo({ part, whole, from: rest, at: now, speed: fast }), fast, now);
  });

  // The window turned, or its height changed under a keyboard.
  const settle = useEffectEvent(() => at.setValue(stands));
  useEffect(() => settle(), [part, whole]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        // A press on what stands in the head stays a press: only a pull up or down is taken.
        onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => Math.abs(dy) > 4 && Math.abs(dy) > Math.abs(dx),
        onPanResponderGrant: () => taken(),
        onPanResponderMove: (_, { dy }) => moved(dy),
        onPanResponderRelease: (_, { dy, vy }) => left(dy, vy),
        onPanResponderTerminate: () => left(0, 0),
      }),
    [],
  );

  useEffect(() => {
    const node = body.current?.getScrollableNode() as unknown as HTMLElement | undefined;
    if (!isWeb || !on || !node) return;
    let from: { x: number; y: number; top: boolean } | null = null;
    let last = { dy: 0, at: 0, speed: 0 };
    let has = false;
    const start = (e: TouchEvent) => {
      const [finger, another] = e.touches;
      from = finger && !another && !writes(e.target) ? { x: finger.clientX, y: finger.clientY, top: atTop(e.target, node) } : null;
    };
    const move = (e: TouchEvent) => {
      const finger = e.touches[0];
      if (!from || !finger) return;
      const [dx, dy] = [finger.clientX - from.x, finger.clientY - from.y];
      if (!has) {
        const does = pulls({ dx, dy, top: from.top });
        // Once the browser scrolls, the finger is the browser's.
        if (does === 'not' || !e.cancelable) {
          from = null;
          return;
        }
        if (does === 'pull') {
          has = true;
          last = { dy, at: e.timeStamp, speed: 0 };
          taken();
        }
      }
      e.preventDefault();
      if (!has) return;
      const since = e.timeStamp - last.at;
      if (since > 0) last = { dy, at: e.timeStamp, speed: (dy - last.dy) / since };
      moved(dy);
    };
    const end = (e: TouchEvent) => {
      if (has) left(last.dy, e.type === 'touchend' ? last.speed : 0);
      from = null;
      has = false;
    };
    node.addEventListener('touchstart', start, { passive: true });
    node.addEventListener('touchmove', move, { passive: false });
    node.addEventListener('touchend', end);
    node.addEventListener('touchcancel', end);
    return () => {
      node.removeEventListener('touchstart', start);
      node.removeEventListener('touchmove', move);
      node.removeEventListener('touchend', end);
      node.removeEventListener('touchcancel', end);
    };
  }, [body, on]);

  const below = (from: number, to: number): By => at.interpolate({ inputRange: [part, whole], outputRange: [from, to], extrapolate: 'clamp' });
  const height = tall ? whole : part;
  return {
    style: isWeb
      ? { height, transform: [{ translateY: at.interpolate({ inputRange: [0, height], outputRange: [height, 0], extrapolateRight: 'clamp' }) }] }
      : { height: below(part, whole), transform: [{ translateY: at.interpolate({ inputRange: [0, part], outputRange: [part, 0], extrapolateRight: 'clamp' }) }] },
    body: tall && whole > part ? { clipPath: at.interpolate({ inputRange: [part, whole], outputRange: [`inset(0px 0px ${whole - part}px 0px)`, 'inset(0px 0px 0px 0px)'], extrapolate: 'clamp' }) } : null,
    foot: tall && whole > part ? { transform: [{ translateY: below(part - whole, 0) }] } : null,
    handlers: pan.panHandlers,
    whole: rest === 'whole',
    part,
    free: top,
    thrown,
    turn: () => {
      if (performance.now() - leftAt.current > CLICK) goTo(rest === 'whole' ? 'part' : 'whole');
    },
  };
}
