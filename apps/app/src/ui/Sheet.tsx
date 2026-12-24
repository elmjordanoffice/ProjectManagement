import { useCallback, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Animated, PanResponder, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { corner, radius, shadow, space } from '@almodeer/tokens';
import type { Thrown } from '../kit/frame/moving';
import { useWayBack } from '../kit/parts/wayBack';
import { useTheme } from '../theme/ThemeProvider';
import { SurfaceContext } from './Bits';
import { Button, IconButton } from './Button';
import { Press } from './Press';
import { XIcon } from './icons';
import { InModal, Window } from './InModal';
import { Text } from './Text';
import { SheetToasts } from './Toast';
import { domProps, isWeb } from './web';

/** Open sheets, the latest last, each with what to call when another opens over it or closes. */
const openSheets: { id: number; update: () => void }[] = [];
let lastSheetId = 0;

/**
 * Whether another sheet is open over this one, such as the calendar over the task panel. A covered
 * sheet is hidden from assistive technology, since the sheet above has the focus.
 */
function useCovered(open: boolean): boolean {
  const [id] = useState(() => ++lastSheetId);
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    if (!open) return;
    const entry = { id, update: () => setCovered(openSheets[openSheets.length - 1]?.id !== id) };
    openSheets.push(entry);
    openSheets.forEach((s) => s.update());
    return () => {
      openSheets.splice(openSheets.indexOf(entry), 1);
      openSheets.forEach((s) => s.update());
      setCovered(false);
    };
  }, [open, id]);
  return covered;
}

/**
 * A sheet: from the bottom edge on phones, a centred panel on wider screens. Focus is trapped
 * inside while it is open, Escape closes it, and focus returns to the control that opened it.
 *
 * On a phone the handle at its top can be dragged down to close it. A sheet with a `medium` detent
 * opens at about half the screen, enough for what is read first; dragging the handle up, or
 * pressing it, makes it full height, and dragging down again brings it back (UX-19). A sheet with a
 * `full` detent is a page of its own: it fills the screen under the status bar whatever it holds, as
 * the New project sheet, the Jira import and the Convert preview do on a phone.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width = 520,
  placement = 'center',
  bodyFocusable = false,
  detent,
  pinned,
  onDismiss,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  width?: number;
  /** `end`: a full-height panel at the end edge on wider screens, so the page beside it stays in view. */
  placement?: 'center' | 'end';
  /** The body is text alone that may scroll, such as a preview: it takes focus, so it can be scrolled from the keyboard. */
  bodyFocusable?: boolean;
  /** On a phone, open at about half the screen's height (`medium`), or at full height however little it holds (`full`). */
  detent?: 'medium' | 'full';
  /** Kept in view under the scrolling body, such as a comment box. */
  pinned?: ReactNode;
  /**
   * Called once the sheet has finished closing and focus has gone back to the control that opened
   * it, for what should happen after that, such as scrolling to what the sheet added.
   */
  onDismiss?: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const phone = t.layout === 'phone';
  const side = placement === 'end' && !phone;
  const modalWhenOnTop = useModalOnlyOnTop();
  const medium = phone && detent === 'medium';
  const page = phone && detent === 'full';
  const [tall, setTall] = useState(false);
  // Once the body has scrolled, a hairline parts it from the title above, so no half-cut line shows under the title.
  const [scrolled, setScrolled] = useState(false);
  // While more of the body waits below, a hairline parts it from the pinned footer, so what is cut off reads as
  // scrolling on under the footer's solid ground rather than as covered by its buttons.
  const [body, setBody] = useState({ shown: 0, content: 0, offset: 0 });
  const moreBelow = body.content - (body.offset + body.shown) > 1;
  useEffect(() => {
    if (open) setTall(false);
  }, [open]);
  const place = useId();
  const threw = useRef<Thrown>({ y: 0, speed: 0 });
  const thrown = useCallback(() => threw.current, []);
  const covered = useCovered(open);
  useWayBack(open && phone, onClose);
  return (
    <Window
      ref={modalWhenOnTop}
      visible={open}
      transparent
      onRequestClose={onClose}
      onDismiss={onDismiss}
      {...domProps({ 'aria-label': title, 'aria-hidden': covered || undefined })}
    >
      <View
        style={{
          flex: 1,
          justifyContent: phone ? 'flex-end' : 'center',
          alignItems: side ? 'flex-end' : 'center',
          padding: phone ? 0 : side ? space[3] : space[6],
        }}
      >
        <InModal
          how={phone ? 'sheet' : 'panel'}
          place={place}
          middle={phone ? undefined : { x: side ? (t.isRTL ? width / 2 : win.width - width / 2) : win.width / 2, y: win.height / 2 }}
          dims={{ colour: side ? 'transparent' : t.c.scrim, onPress: onClose }}
          thrown={thrown}
          style={{
            width: phone ? '100%' : width,
            maxWidth: '100%',
            maxHeight: page ? '100%' : phone ? '92%' : side ? '100%' : '86%',
            height: side || page ? '100%' : medium ? (tall ? '92%' : '60%') : undefined,
          }}
        >
          <Panel
            phone={phone}
            onClose={onClose}
            medium={medium}
            tall={tall}
            onTall={setTall}
            threw={threw}
            style={{
              flexGrow: 1,
              flexShrink: 1,
              backgroundColor: t.c.raised,
              borderRadius: phone ? 0 : radius.l,
              borderTopStartRadius: page ? 0 : phone ? radius.xl : radius.l,
              borderTopEndRadius: page ? 0 : phone ? radius.xl : radius.l,
              paddingTop: page ? insets.top : 0,
              ...corner,
              boxShadow: shadow(3, t.appearance),
              paddingBottom: phone ? insets.bottom : 0,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[3], paddingHorizontal: space[6], paddingTop: medium ? 0 : phone ? space[1] : space[6] }}>
              <View style={{ flex: 1, gap: space[1] }}>
                <Text variant="title2" level={2}>
                  {title}
                </Text>
                {description ? (
                  <Text variant="body" tone="muted">
                    {description}
                  </Text>
                ) : null}
              </View>
              <IconButton icon={XIcon} label={t.m.common.close} onPress={onClose} />
            </View>
            <View aria-hidden style={{ height: StyleSheet.hairlineWidth, marginTop: space[2], backgroundColor: scrolled ? t.c.line : 'transparent' }} />
            <ScrollView
              onScroll={(e) => {
                const y = e.nativeEvent.contentOffset.y;
                setScrolled(y > 0);
                setBody((b) => (b.offset === y ? b : { ...b, offset: y }));
              }}
              onLayout={(e) => {
                const shown = e.nativeEvent.layout.height;
                setBody((b) => (b.shown === shown ? b : { ...b, shown }));
              }}
              onContentSizeChange={(_, content) => setBody((b) => (b.content === content ? b : { ...b, content }))}
              scrollEventThrottle={32}
              contentContainerStyle={{ padding: space[6], paddingTop: space[6] - space[2], gap: space[4] }}
              keyboardShouldPersistTaps="handled"
              role={bodyFocusable ? 'region' : undefined}
              tabIndex={bodyFocusable ? 0 : undefined}
              aria-label={bodyFocusable ? title : undefined}
            >
              <SurfaceContext.Provider value="raised">{children}</SurfaceContext.Provider>
            </ScrollView>
            {pinned ? (
              <View style={{ borderTopWidth: 1, borderColor: t.c.line, paddingHorizontal: space[4], paddingTop: space[3], paddingBottom: footer ? 0 : space[3] }}>{pinned}</View>
            ) : null}
            {footer ? (
              <View
                style={{
                  flexDirection: phone ? 'column-reverse' : 'row',
                  justifyContent: 'flex-end',
                  gap: space[3],
                  paddingHorizontal: space[6],
                  paddingTop: space[3],
                  paddingBottom: space[6],
                  // Solid, so nothing of the body shows through it; the hairline above marks where the body goes on beneath it.
                  backgroundColor: t.c.raised,
                  // Wider than a phone the panel keeps its rounded bottom corners under the footer's solid ground.
                  borderBottomStartRadius: phone ? 0 : radius.l,
                  borderBottomEndRadius: phone ? 0 : radius.l,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: moreBelow && !pinned ? t.c.line : 'transparent',
                }}
              >
                {footer}
              </View>
            ) : null}
          </Panel>
        </InModal>
        <SheetToasts open={open} />
      </View>
    </Window>
  );
}

/**
 * react-native-web keeps aria-modal on every open modal but gives only the top one the dialog role,
 * so a sheet with a confirmation open over it would be an element without a role that claims to be
 * modal, which assistive technology cannot make sense of. This drops aria-modal from a sheet while
 * another dialog covers it and puts it back when the sheet is on top again. Watching the role keeps
 * it in step with react-native-web's own record of which modal is on top.
 */
function useModalOnlyOnTop(): (node: unknown) => void {
  const stop = useRef<(() => void) | null>(null);
  return useCallback((node: unknown) => {
    stop.current?.();
    stop.current = null;
    if (!isWeb || !(node instanceof HTMLElement)) return;
    const sync = () => {
      const covered = node.getAttribute('role') !== 'dialog' && document.querySelector('[role="dialog"][aria-modal="true"]') !== null;
      if (covered) node.removeAttribute('aria-modal');
      else node.setAttribute('aria-modal', 'true');
    };
    const observer = new MutationObserver(sync);
    observer.observe(node, { attributes: true, attributeFilter: ['role'] });
    stop.current = () => observer.disconnect();
  }, []);
}

/** How far down the handle is dragged, in points, before letting go closes the sheet or makes it shorter. */
const DRAG_CLOSE = 80;

/**
 * The sheet's panel. On a phone it carries the handle: dragged down it follows the finger and, let
 * go far enough down, closes the sheet or brings a tall one back to half height; dragged up it makes
 * a half-height sheet tall. With a medium detent the handle is also a button that does the same.
 */
function Panel({
  phone,
  onClose,
  medium,
  tall,
  onTall,
  threw,
  style,
  children,
}: {
  phone: boolean;
  onClose: () => void;
  medium: boolean;
  tall: boolean;
  onTall: (tall: boolean) => void;
  /** How a finger that closed it let go of it. */
  threw: RefObject<Thrown>;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const t = useTheme();
  const drag = useRef(new Animated.Value(0)).current;
  const latest = useRef({ onClose, medium, tall, onTall, reduce: t.prefs.reduceMotion });
  latest.current = { onClose, medium, tall, onTall, reduce: t.prefs.reduceMotion };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      // Captured on the way down, so a drag that starts on the handle's button moves the sheet; a tap still presses it.
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dy) > 4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        const now = latest.current;
        const back = () => (now.reduce ? drag.setValue(0) : Animated.spring(drag, { toValue: 0, useNativeDriver: false, bounciness: 0 }).start());
        if (g.dy > DRAG_CLOSE || g.vy > 1) {
          if (now.medium && now.tall) {
            now.onTall(false);
            back();
          } else {
            threw.current = { y: Math.max(0, g.dy), speed: Math.max(0, g.vy) };
            now.onClose();
          }
          return;
        }
        if (g.dy < -DRAG_CLOSE / 2 && now.medium && !now.tall) now.onTall(true);
        back();
      },
      onPanResponderTerminate: () => drag.setValue(0),
    }),
  ).current;

  if (!phone) return <View style={style}>{children}</View>;
  const bar = <View style={{ width: 36, height: 5, borderRadius: 3, backgroundColor: t.c.controlLine }} />;
  return (
    <Animated.View style={[style, { transform: [{ translateY: drag }] }]}>
      <View {...pan.panHandlers} style={{ alignSelf: 'stretch', alignItems: 'center' }}>
        {medium ? (
          <Press
            role="button"
            aria-label={tall ? t.m.handheld.sheetShorter : t.m.handheld.sheetTaller}
            aria-expanded={tall}
            onPress={() => onTall(!tall)}
            // A fingertip's height, as every control on a phone is; the bar drawn in it stays small.
            style={{ width: 88, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            {bar}
          </Press>
        ) : (
          <View aria-hidden style={{ width: 88, height: 28, alignItems: 'center', justifyContent: 'center' }}>
            {bar}
          </View>
        )}
      </View>
      {children}
    </Animated.View>
  );
}

/** A confirmation. Destructive confirmations name the thing affected in the title. */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  destructive,
  busy,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  body?: string;
  /** Under the words, what the confirmation is about: a list of what stays open, say. */
  children?: ReactNode;
  confirmLabel: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      title={title}
      description={body}
      width={440}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onCancel} block={phone} />
          <Button label={confirmLabel} variant={destructive ? 'destructive' : 'primary'} onPress={onConfirm} loading={busy} block={phone} />
        </>
      }
    >
      {children}
    </Sheet>
  );
}
