import { useCallback, useRef, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radius, shadow, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, IconButton } from './Button';
import { XIcon } from './icons';
import { Text } from './Text';
import { domProps, isWeb } from './web';

/**
 * A sheet: from the bottom edge on phones, a centred panel on wider screens. Focus is trapped
 * inside while it is open, Escape closes it, and focus returns to the control that opened it.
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
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const phone = t.layout === 'phone';
  const side = placement === 'end' && !phone;
  const modalWhenOnTop = useModalOnlyOnTop();
  return (
    <Modal
      ref={modalWhenOnTop}
      visible={open}
      transparent
      animationType={t.prefs.reduceMotion ? 'fade' : phone ? 'slide' : 'fade'}
      onRequestClose={onClose}
      {...domProps({ 'aria-label': title })}
    >
      <View
        style={{
          flex: 1,
          justifyContent: phone ? 'flex-end' : 'center',
          alignItems: side ? 'flex-end' : 'center',
          padding: phone ? 0 : side ? space[3] : space[6],
        }}
      >
        <Pressable
          aria-hidden
          tabIndex={-1}
          focusable={false}
          onPress={onClose}
          style={{ position: 'absolute', inset: 0, backgroundColor: side ? 'transparent' : t.c.scrim }}
        />
        <View
          style={{
            width: phone ? '100%' : width,
            maxWidth: '100%',
            maxHeight: phone ? '92%' : side ? '100%' : '86%',
            height: side ? '100%' : undefined,
            backgroundColor: t.c.raised,
            borderRadius: phone ? 0 : radius.l,
            borderTopStartRadius: phone ? radius.xl : radius.l,
            borderTopEndRadius: phone ? radius.xl : radius.l,
            borderCurve: 'continuous',
            boxShadow: shadow(3, t.appearance),
            paddingBottom: phone ? insets.bottom : 0,
          }}
        >
          {phone ? <View aria-hidden style={{ alignSelf: 'center', width: 36, height: 5, borderRadius: 3, backgroundColor: t.c.line, marginTop: space[2] }} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[3], paddingHorizontal: space[6], paddingTop: phone ? space[3] : space[6] }}>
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
          <ScrollView contentContainerStyle={{ padding: space[6], gap: space[4] }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? (
            <View
              style={{
                flexDirection: phone ? 'column-reverse' : 'row',
                justifyContent: 'flex-end',
                gap: space[3],
                paddingHorizontal: space[6],
                paddingBottom: space[6],
              }}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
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
}: {
  open: boolean;
  title: string;
  body?: string;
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
    />
  );
}
