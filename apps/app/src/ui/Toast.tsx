import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { corner, radius, shadow, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { CheckIcon, WarningIcon } from './icons';
import { Press } from './Press';
import { Text } from './Text';

interface ToastItem {
  id: number;
  tone: 'success' | 'error';
  message: string;
  action?: { label: string; run: () => void };
}

const ToastContext = createContext<(t: Omit<ToastItem, 'id'>) => void>(() => undefined);

const VISIBLE_MS = 5000;

/** Short confirmations in a polite live region. Each stays at least five seconds and pauses while hovered. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<ToastItem[]>([]);
  const next = useRef(1);
  const show = useCallback((item: Omit<ToastItem, 'id'>) => {
    const id = next.current++;
    setItems((list) => [...list.slice(-2), { ...item, id }]);
  }, []);
  const dismiss = useCallback((id: number) => setItems((list) => list.filter((i) => i.id !== id)), []);
  const bottom = (t.layout === 'phone' ? 96 : space[6]) + insets.bottom;
  return (
    <ToastContext.Provider value={show}>
      {children}
      <View
        aria-live="polite"
        accessibilityLiveRegion="polite"
        pointerEvents="box-none"
        style={{ position: 'absolute', bottom, start: 0, end: 0, alignItems: 'center', gap: space[2], paddingHorizontal: space[4] }}
      >
        {items.map((item) => (
          <ToastView key={item.id} item={item} onDone={() => dismiss(item.id)} />
        ))}
      </View>
    </ToastContext.Provider>
  );
}

function ToastView({ item, onDone }: { item: ToastItem; onDone: () => void }) {
  const t = useTheme();
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const timer = setTimeout(onDone, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [paused, onDone]);
  return (
    <View
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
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
      }}
    >
      <Icon icon={item.tone === 'success' ? CheckIcon : WarningIcon} size={18} color={t.c.onButton} />
      <Text variant="body" tone="onButton" style={{ flexShrink: 1 }}>
        {item.message}
      </Text>
      {item.action ? (
        <Press
          role="button"
          aria-label={item.action.label}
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
    </View>
  );
}

export function useToast() {
  const show = useContext(ToastContext);
  return useMemo(
    () => ({
      success: (message: string, action?: ToastItem['action']) => show({ tone: 'success', message, action }),
      error: (message: string, action?: ToastItem['action']) => show({ tone: 'error', message, action }),
    }),
    [show],
  );
}
