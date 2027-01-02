import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { holdHyphens } from '@almodeer/i18n';
import { corner, radius, shadow, space } from '@almodeer/tokens';
import { lined } from '../kit/edge';
import { Grown } from '../kit/frame/Grown';
import { useStack } from '../kit/frame/useStack';
import type { TargetNode } from '../kit/Target';
import { spoke } from '../lib/fromPanel';
import { onSaveUnanswered } from '../lib/unanswered';
import { saveErrorText } from '../lib/readErrorText';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { CheckIcon, WarningIcon } from './icons';
import { Press } from './Press';
import { standing } from './standing';
import { Text } from './Text';
import { domProps } from './web';

interface ToastItem {
  id: number;
  tone: 'success' | 'error' | 'asked';
  message: string;
  action?: { label: string; run: () => void };
  /** Until it is pressed away: it tells of something that the person didn't do and may not have seen happen. */
  stays?: true;
}

/** Shows one, and gives what takes it away again. `named`: it says which change it is about, so the notice that no answer came can't have said it already. */
type Show = (t: Omit<ToastItem, 'id'>, named?: boolean) => () => void;
const nothing = () => undefined;
const ToastContext = createContext<Show>(() => nothing);

/** What is on show, and the open sheets that can show it: a sheet covers the page, so the one on top shows it in the page's place. */
interface Shown {
  items: ToastItem[];
  dismiss: (id: number) => void;
  sheets: readonly string[];
  enter: (sheet: string) => () => void;
}
const ShownContext = createContext<Shown>({ items: [], dismiss: () => undefined, sheets: [], enter: () => () => undefined });

const VISIBLE_MS = 5000;
const NONE: ToastItem[] = [];

/** A page's own words for a save, said this soon after the notice that no answer came, are about the same save. */
const SAME_SAVE_MS = 1000;

/** Short confirmations in a polite live region, three at once at most (`standing`). Each stays at least five seconds unless a fourth takes its room, as long as the pointer or the keyboard is on it, and one that says so (`stays`) until it is pressed away. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const [items, setItems] = useState<ToastItem[]>([]);
  const [sheets, setSheets] = useState<readonly string[]>([]);
  const next = useRef(1);
  const dismiss = useCallback((id: number) => setItems((list) => list.filter((i) => i.id !== id)), []);
  const add = useCallback<Show>(
    (item) => {
      const id = next.current++;
      spoke();
      setItems((list) => standing(list, { ...item, id }));
      return () => dismiss(id);
    },
    [dismiss],
  );
  const words = useRef(t);
  words.current = t;
  const noAnswerAt = useRef(0);
  useEffect(
    () =>
      onSaveUnanswered((error) => {
        noAnswerAt.current = Date.now();
        add({ tone: 'error', message: saveErrorText(words.current, error) });
      }),
    [add],
  );
  const show = useCallback<Show>((item, named) => (item.tone === 'error' && !named && Date.now() - noAnswerAt.current < SAME_SAVE_MS ? nothing : add(item)), [add]);
  const enter = useCallback((sheet: string) => {
    setSheets((list) => [...list, sheet]);
    return () => setSheets((list) => list.filter((s) => s !== sheet));
  }, []);
  const shown = useMemo(() => ({ items, dismiss, sheets, enter }), [items, dismiss, sheets, enter]);
  return (
    <ToastContext.Provider value={show}>
      <ShownContext.Provider value={shown}>
        {children}
        <Toasts here={sheets.length === 0} />
      </ShownContext.Provider>
    </ToastContext.Provider>
  );
}

/** The toasts of an open sheet, at its top so they never cover its buttons. */
export function SheetToasts({ open }: { open: boolean }) {
  const id = useId();
  const { sheets, enter } = useContext(ShownContext);
  useEffect(() => (open ? enter(id) : undefined), [open, enter, id]);
  return <Toasts here={sheets[sheets.length - 1] === id} top />;
}

function Toasts({ here, top = false }: { here: boolean; top?: boolean }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { items, dismiss } = useContext(ShownContext);
  const stack = useRef<TargetNode>(null);
  const shown = here ? items : NONE;
  useStack(stack, top ? 'top' : 'bottom', shown);
  const at = top ? { top: space[4] + insets.top } : { bottom: (t.layout === 'phone' ? 96 : space[6]) + insets.bottom };
  return (
    <View
      ref={stack}
      aria-live="polite"
      accessibilityLiveRegion="polite"
      pointerEvents="box-none"
      style={{ position: 'absolute', ...at, start: 0, end: 0, alignItems: 'center', gap: space[2], paddingHorizontal: space[4] }}
    >
      {shown.map((item) => (
        <ToastView key={item.id} item={item} onDone={() => dismiss(item.id)} />
      ))}
    </View>
  );
}

function ToastView({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const t = useTheme();
  const words = useId();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = item.stays || hovered || focused;
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(onDone, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [paused, onDone]);
  return (
    <Grown
      how="message"
      solid
      place={`message-${item.id}`}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: space[3],
        maxWidth: 480,
        minHeight: 44,
        paddingStart: space[4],
        paddingEnd: item.action ? space[2] : space[4],
        paddingVertical: space[2],
        borderRadius: radius.m,
        ...corner,
        backgroundColor: t.c.button,
        boxShadow: shadow(2, t.appearance),
        ...lined(1),
      }}
    >
      {item.tone === 'asked' ? null : <Icon icon={item.tone === 'success' ? CheckIcon : WarningIcon} size={18} color={t.c.onButton} />}
      <Text id={words} variant="body" tone="onButton" style={{ flexShrink: 1 }}>
        {holdHyphens(item.message)}
      </Text>
      {item.action ? (
        <Press
          role="button"
          aria-label={item.action.label}
          // Several can stand at once, each with an "Undo": this one is heard with what it undoes.
          {...domProps({ 'aria-describedby': words })}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onPress={() => {
            item.action?.run();
            onDone();
          }}
          style={({ hovered }) => ({ paddingHorizontal: space[3], minHeight: t.touch ? 44 : 32, justifyContent: 'center', borderRadius: radius.s, opacity: hovered ? 0.8 : 1 })}
        >
          <Text variant="body" weight="600" tone="onButton">
            {item.action.label}
          </Text>
        </Press>
      ) : null}
    </Grown>
  );
}

export function useToast() {
  const show = useContext(ToastContext);
  return useMemo(
    () => ({
      success: (message: string, action?: ToastItem['action']) => show({ tone: 'success', message, action }),
      error: (message: string, action?: ToastItem['action']) => show({ tone: 'error', message, action }),
      /** A change that failed, by the name of what it was made to. */
      failed: (message: string, action?: ToastItem['action']) => show({ tone: 'error', message, action }, true),
      /** Neither: something to answer, such as whether to undo a change made on another page. */
      asked: (message: string, action?: ToastItem['action']) => show({ tone: 'asked', message, action }),
      /** What happened to the person's own pages. `read` is the word on what takes it away. */
      stays: (message: string, read: string) => show({ tone: 'asked', message, action: { label: read, run: () => undefined }, stays: true }),
    }),
    [show],
  );
}
